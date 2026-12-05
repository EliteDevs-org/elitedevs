const assert = require('node:assert/strict');
const { test, beforeEach, afterEach } = require('node:test');
const handler = require('../api/website-visit.js');
const keys = ['RECEIVER_WEBSITE_VISIT_URL','RECEIVER_EXTENSION_CLICK_URL','RECEIVER_TOKEN','ALLOWED_ORIGINS','ALLOWED_ORIGIN'];
let saved, originalFetch, calls;
beforeEach(() => {
  saved=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
  keys.forEach(key=>delete process.env[key]);
  originalFetch=global.fetch;calls=[];
  global.fetch=async (...args)=>{calls.push(args);return {ok:true};};
});
afterEach(() => {for(const key of keys){if(saved[key]===undefined)delete process.env[key];else process.env[key]=saved[key];}global.fetch=originalFetch;});
async function request(body,headers={},method='POST') {
  const res={headers:{},setHeader(k,v){this.headers[k]=v;},status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;}};
  await handler({body,headers,method},res);
  assert.equal(res.headers['cache-control'],'no-store');
  return res;
}
test('a visit is forwarded without query strings, visitor identifiers or spoofed times',async()=>{
  process.env.RECEIVER_EXTENSION_CLICK_URL='https://receiver.invalid/api/extension-click';
  process.env.RECEIVER_TOKEN='shared-test-token';
  const res=await request(Buffer.from(JSON.stringify({path:'/?email=private@example.invalid#secret',source:'tab-sorter-pro',ip:'private',viewed_at:'1900-01-01'})));
  assert.deepEqual(res.body,{accepted:true,stored:true});
  assert.equal(calls[0][0],'https://receiver.invalid/api/website-visit');
  assert.equal(calls[0][1].headers['x-receiver-token'],'shared-test-token');
  const event=JSON.parse(calls[0][1].body);
  assert.deepEqual(Object.keys(event).sort(),['path','source','viewed_at']);
  assert.equal(event.path,'/');assert.equal(event.source,'tab-sorter-pro');
  assert.ok(Date.parse(event.viewed_at)>Date.parse('2026-01-01'));
  assert.ok(calls[0][1].signal instanceof AbortSignal);
  assert.doesNotMatch(calls[0][1].body,/private|secret|1900/);
});
test('invalid input, foreign origins, private dashboard visits and GET requests never reach storage',async()=>{
  process.env.RECEIVER_WEBSITE_VISIT_URL='https://receiver.invalid/api/website-visit';
  for(const body of [null,[],undefined,'null','{bad',Buffer.from('[]'),{path:'https://evil.invalid'},{path:'//evil.invalid'},{path:'/bad\\path'},{path:'/bad\npath'},{path:'/'+'a'.repeat(513)},{path:'/',padding:'a'.repeat(4096)}])assert.equal((await request(body)).statusCode,400);
  assert.equal((await request({path:'/'},{'content-length':'4097'})).statusCode,400);
  assert.equal((await request({path:'/'},{origin:'https://evil.invalid'})).statusCode,403);
  assert.equal((await request({path:'/'},{},'GET')).statusCode,405);
  for(const path of ['/developer','/developer.html','/developer/?password=secret'])assert.deepEqual((await request({path})).body,{accepted:false,stored:false});
  assert.equal(calls.length,0);
});
test('missing or unavailable receivers never fabricate stored analytics',async()=>{
  assert.deepEqual((await request({path:'/'})).body,{accepted:true,stored:false});
  process.env.RECEIVER_WEBSITE_VISIT_URL='https://receiver.invalid/api/website-visit';
  for(const responder of [async()=>({ok:false}),async()=>{throw Error('offline');}]){
    global.fetch=responder;
    assert.deepEqual((await request({path:'/'})).body,{accepted:true,stored:false});
  }
});
test('the explicit receiver overrides derivation and unknown sources become website',async()=>{
  process.env.RECEIVER_WEBSITE_VISIT_URL='https://receiver.invalid/custom-visit';
  process.env.RECEIVER_EXTENSION_CLICK_URL='https://receiver.invalid/api/extension-click';
  await request({path:'/about?secret=value',source:'someone@example.invalid'});
  assert.equal(calls[0][0],'https://receiver.invalid/custom-visit');
  assert.equal(JSON.parse(calls[0][1].body).source,'website');
  assert.equal(JSON.parse(calls[0][1].body).path,'/about');
});
