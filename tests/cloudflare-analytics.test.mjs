import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../deploy/worker.mjs';
test('Cloudflare forwards the new activity route with trusted country/city and unchanged body',async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,init)=>{calls.push({url,init,body:await new Response(init.body).text()});return new Response('{"accepted":true,"stored":true}',{headers:{'content-type':'application/json'}});});
  const request=new Request('https://www.elitedevs.org/api/activity-event',{method:'POST',headers:{origin:'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','content-type':'application/json','x-elitedevs-city':'spoofed'},body:'{"event_type":"page_time"}'});
  Object.defineProperty(request,'cf',{value:{city:'New York',country:'US'}});
  const response=await worker.fetch(request,{ASSETS:{fetch(){throw Error('API must not use static assets');}}});
  assert.equal(response.status,200);assert.equal(calls[0].url,'https://api.elitedevs.org/api/activity-event');
  assert.equal(calls[0].init.headers.get('x-elitedevs-city'),'New%20York');assert.equal(calls[0].init.headers.get('x-elitedevs-country'),'US');
  assert.equal(calls[0].body,'{"event_type":"page_time"}');assert.equal(calls[0].init.headers.get('origin'),'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
});
test('all six fixed store routes still serve the existing redirect page',async()=>{
  for(const product of ['tab-sorter-pro','focus-blocker','human-doc-typer'])for(const store of ['chromewebstore','edgeaddons']){
    let path;
    const response=await worker.fetch(new Request(`https://www.elitedevs.org/${product}/${store}`),{ASSETS:{async fetch(request){path=new URL(request.url).pathname;return new Response('store redirect');}}});
    assert.equal(path,'/extension-chromewebstore');assert.equal(await response.text(),'store redirect');
  }
});
