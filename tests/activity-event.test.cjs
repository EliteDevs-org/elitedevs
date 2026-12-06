const assert=require('node:assert/strict');
const {test,beforeEach,afterEach}=require('node:test');
const handler=require('../api/activity-event.js');
const event={event_id:'00000000-0000-4000-8000-000000000001',view_id:'00000000-0000-4000-8000-000000000002',event_type:'link_click',page:'/extension/tab-sorter-pro/updates',source:'update-page',product:'tab-sorter-pro',version:'2.3.1',visible_ms:12000,elapsed_ms:15000,target:'https://www.elitedevs.org/tab-sorter-pro/edgeaddons?secret=excluded',control:'edge-install'};
let previousFetch,env,calls;
beforeEach(()=>{previousFetch=global.fetch;calls=[];env={...process.env};delete process.env.RECEIVER_ACTIVITY_URL;delete process.env.RECEIVER_EXTENSION_CLICK_URL;global.fetch=async(...args)=>{calls.push(args);return {ok:true};};});
afterEach(()=>{global.fetch=previousFetch;for(const key of ['RECEIVER_ACTIVITY_URL','RECEIVER_EXTENSION_CLICK_URL','RECEIVER_TOKEN']){if(env[key]===undefined)delete process.env[key];else process.env[key]=env[key];}});
async function request(body,headers={},method='POST'){const res={headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.statusCode=n;return this;},json(body){this.body=body;return this;},end(){return this;}};await handler({body,headers,method},res);return res;}
test('detailed events use server time and coarse host location while excluding IPs and query values',async()=>{
  process.env.RECEIVER_EXTENSION_CLICK_URL='https://receiver.invalid/api/extension-click';process.env.RECEIVER_TOKEN='test-token';
  const result=await request(Buffer.from(JSON.stringify({...event,ip:'private',location:{city:'spoofed'},occurred_at:'1900-01-01'})),{origin:'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','x-vercel-ip-city':'Amsterdam','x-vercel-ip-country':'NL','x-forwarded-for':'203.0.113.1'});
  assert.deepEqual(result.body,{accepted:true,stored:true});assert.equal(calls[0][0],'https://receiver.invalid/api/activity-event');
  const forwarded=JSON.parse(calls[0][1].body);assert.deepEqual(forwarded.location,{city:'Amsterdam',country:'NL',region:''});assert.ok(Date.parse(forwarded.occurred_at)>Date.parse('2026-01-01'));
  assert.equal(forwarded.target,'https://www.elitedevs.org/tab-sorter-pro/edgeaddons');assert.doesNotMatch(calls[0][1].body,/private|secret|spoofed|203\.0\.113|1900/);
});
test('private pages, invalid timing/IDs and foreign origins do not write events',async()=>{
  for(const override of [{event_id:'invalid'},{view_id:null},{event_type:'typing'},{source:'docs'},{product:'unknown'},{page:'/developer'},{page:'/extension/human-doc-typer/updates'},{visible_ms:-1},{visible_ms:90000000},{visible_ms:20000},{visible_ms:true},{version:'secret'},{target:'javascript:alert(1)'},{page:'//private.invalid'}])assert.equal((await request({...event,...override})).statusCode,400);
  assert.equal((await request(event,{origin:'https://evil.invalid'})).statusCode,403);assert.equal(calls.length,0);
});
test('preflight permits only fixed website origins or extension origins; delivery failure stays honest',async()=>{
  const preflight=await request(undefined,{origin:'https://www.elitedevs.org'},'OPTIONS');assert.equal(preflight.statusCode,204);assert.equal(preflight.headers['access-control-allow-origin'],'https://www.elitedevs.org');
  assert.deepEqual((await request(event)).body,{accepted:true,stored:false});
  process.env.RECEIVER_ACTIVITY_URL='https://receiver.invalid/activity';global.fetch=async()=>{throw Error('offline');};assert.deepEqual((await request(event)).body,{accepted:true,stored:false});
});
