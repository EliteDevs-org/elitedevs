import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createActivityTracker} from '../scripts/activity-client.mjs';
function fixture(){
  let time=0,sequence=0,heartbeat;
  const sent=[],handlers={};
  const eventTarget={addEventListener(type,fn){(handlers[type]||=new Set()).add(fn);},removeEventListener(type,fn){handlers[type]?.delete(fn);}};
  const doc={...eventTarget,visibilityState:'visible'};
  const win={...eventTarget,location:new URL('https://www.elitedevs.org/projects/tab-sorter-pro'),setInterval(fn){heartbeat=fn;return 1;},clearInterval(){heartbeat=undefined;}};
  const tracker=createActivityTracker({send:e=>sent.push(e),page:'/projects/tab-sorter-pro',source:'website',doc,win,clock:()=>time,uuid:()=>`event-${++sequence}`});
  const emit=(type,extra={})=>{for(const fn of [...handlers[type]||[]])fn({type,...extra});};
  return{tracker,doc,win,sent,emit,advance(ms){time+=ms;},heartbeat(){heartbeat?.();}};
}
test('no events before start; start and stop do not create duplicate listeners or background reports',()=>{
  const f=fixture();f.advance(1000);f.heartbeat();assert.equal(f.sent.length,0);
  f.tracker.start();f.tracker.start();assert.equal(f.sent.length,1);assert.equal(f.sent[0].event_type,'page_view');
  f.tracker.stop();f.advance(5000);f.heartbeat();f.emit('pagehide');assert.equal(f.sent.length,1);
});
test('hidden time is excluded and timing reports are cumulative, including back/forward cache',()=>{
  const f=fixture();f.tracker.start();f.advance(12000);f.doc.visibilityState='hidden';f.emit('visibilitychange');
  assert.equal(f.sent.at(-1).visible_ms,12000);
  f.advance(60000);f.heartbeat();assert.equal(f.sent.length,2);
  f.doc.visibilityState='visible';f.emit('visibilitychange');f.advance(8000);f.heartbeat();
  assert.equal(f.sent.at(-1).visible_ms,20000);assert.equal(f.sent.at(-1).elapsed_ms,80000);
  f.emit('pagehide');f.advance(90000);f.emit('pageshow');f.advance(2000);f.emit('pagehide');
  assert.equal(f.sent.at(-1).visible_ms,22000);
  assert.equal(new Set(f.sent.map(e=>e.view_id)).size,1);assert.equal(new Set(f.sent.map(e=>e.event_id)).size,f.sent.length);
});
test('link targets strip private queries and fragments; right clicks, downloads and consent controls are ignored',()=>{
  const f=fixture();f.tracker.start();
  const link={tagName:'A',href:'https://www.elitedevs.org/tab-sorter-pro/edgeaddons?private=secret#token',id:'',hasAttribute:()=>false,getAttribute:()=>null,closest:()=>null};
  f.emit('click',{button:0,target:{closest:()=>link}});
  assert.equal(f.sent.at(-1).target,'https://www.elitedevs.org/tab-sorter-pro/edgeaddons');assert.doesNotMatch(JSON.stringify(f.sent),/secret|token/);
  const count=f.sent.length;f.emit('auxclick',{button:2,target:{closest:()=>link}});assert.equal(f.sent.length,count);
  link.closest=()=>({});f.emit('click',{button:0,target:{closest:()=>link}});assert.equal(f.sent.length,count);
});
test('middle clicks and named buttons are recorded without intercepting navigation or form values',()=>{
  const f=fixture();f.tracker.start();
  const button={tagName:'BUTTON',id:'view-discover',textContent:'Private text never read',hasAttribute:()=>false,getAttribute:()=>null,closest:()=>null};
  f.emit('click',{button:0,target:{closest:()=>button}});assert.equal(f.sent.at(-1).control,'view-discover');assert.equal(f.sent.at(-1).event_type,'button_click');
  const link={...button,tagName:'A',href:'https://github.com/EliteDevs-org/elitedevs',id:''};f.emit('auxclick',{button:1,target:{closest:()=>link}});assert.equal(f.sent.at(-1).event_type,'link_click');
  assert.doesNotMatch(JSON.stringify(f.sent),/Private text/);
});
