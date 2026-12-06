import {createActivityTracker} from './activity-client.mjs';
(function () {
  if(window.__eliteDevsAnalytics)return;
  window.__eliteDevsAnalytics=true;
  if(!['elitedevs.org','www.elitedevs.org'].includes(location.hostname))return;
  if(navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true)return;
  if(/^\/developer(?:\.html)?\/?$/.test(location.pathname)||/^\/(focus-blocker|tab-sorter-pro|human-doc-typer)\/(chromewebstore|edgeaddons)\/?$/.test(location.pathname))return;
  // Respect an explicit refusal saved by earlier versions; no new preference is stored.
  try{if(localStorage.getItem('elitedevs:analytics-consent:v1')==='no')return;}catch{}
  const products={'iicmneboehhnamjbbnfblejfgemgihnd':'tab-sorter-pro','jnogomlcblccgnpnodfgeecahhpcfaod':'human-doc-typer','dlbjkoeipepfliekbhiojgalkbdhhogi':'focus-blocker','knijhblmdgkokapjnghamplmlpmiohpm':'tab-sorter-pro','ifkmhllgkeemkllfmphclanamonaaefd':'human-doc-typer','blbdfgcopalolnckkhfbdnnfpmaillpl':'focus-blocker'};
  const chromeIds=new Set(['iicmneboehhnamjbbnfblejfgemgihnd','jnogomlcblccgnpnodfgeecahhpcfaod','dlbjkoeipepfliekbhiojgalkbdhhogi']);
  let tracker;
  function send(endpoint,payload){
    const body=JSON.stringify(payload);
    try{if(navigator.sendBeacon?.(endpoint,new Blob([body],{type:'application/json'})))return;}catch{}
    try{Promise.resolve(fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body,credentials:'omit',keepalive:true})).catch(()=>{});}catch{}
  }
  function storeFallback(event){
    if(event.type==='auxclick'?event.button!==1:event.button!==0)return;
    const anchor=(event.target?.closest?event.target:event.target?.parentElement)?.closest('a[href]');
    if(!anchor||anchor.hasAttribute('download'))return;
    let url;try{url=new URL(anchor.href,location.href);}catch{return;}
    if(url.protocol!=='https:'||url.username||url.password||url.port)return;
    const store=['chromewebstore.google.com','chrome.google.com'].includes(url.hostname)?'chrome':url.hostname==='microsoftedge.microsoft.com'?'edge':null;
    const id=url.pathname.split('/').filter(Boolean).pop();
    if(!store||!url.pathname.includes('/detail/')||!Object.hasOwn(products,id)||chromeIds.has(id)!==(store==='chrome'))return;
    send('/api/extension-click',{extension:products[id],store,client_timestamp:new Date().toISOString(),path:`/${products[id]}/${store==='chrome'?'chromewebstore':'edgeaddons'}`});
  }
  function start(){
    if(tracker)return;
    const product=new URL(location.href).searchParams.get('source')||'';
    tracker=createActivityTracker({page:location.pathname.slice(0,180),source:'website',product:Object.values(products).includes(product)?product:'',send:event=>send('/api/activity-event',event)});
    tracker.start();document.addEventListener('click',storeFallback,true);document.addEventListener('auxclick',storeFallback,true);
  }
  start();
})();
