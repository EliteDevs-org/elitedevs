import {createActivityTracker} from './activity-client.mjs';
(function () {
  if(window.__eliteDevsAnalytics)return;
  window.__eliteDevsAnalytics=true;
  if(!['elitedevs.org','www.elitedevs.org'].includes(location.hostname))return;
  if(navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true)return;
  if(/^\/developer(?:\.html)?\/?$/.test(location.pathname)||/^\/(focus-blocker|tab-sorter-pro|human-doc-typer)\/(chromewebstore|edgeaddons)\/?$/.test(location.pathname))return;
  const stylesheet=document.createElement('link');stylesheet.rel='stylesheet';stylesheet.href='/styles/analytics.css';document.head.appendChild(stylesheet);
  const key='elitedevs:analytics-consent:v1';
  const products={'iicmneboehhnamjbbnfblejfgemgihnd':'tab-sorter-pro','jnogomlcblccgnpnodfgeecahhpcfaod':'human-doc-typer','dlbjkoeipepfliekbhiojgalkbdhhogi':'focus-blocker','knijhblmdgkokapjnghamplmlpmiohpm':'tab-sorter-pro','ifkmhllgkeemkllfmphclanamonaaefd':'human-doc-typer','blbdfgcopalolnckkhfbdnnfpmaillpl':'focus-blocker'};
  const chromeIds=new Set(['iicmneboehhnamjbbnfblejfgemgihnd','jnogomlcblccgnpnodfgeecahhpcfaod','dlbjkoeipepfliekbhiojgalkbdhhogi']);
  let choice='',tracker;
  try{choice=localStorage.getItem(key)||'';}catch{}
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
  function stop(){tracker?.stop();tracker=undefined;document.removeEventListener('click',storeFallback,true);document.removeEventListener('auxclick',storeFallback,true);}
  const panel=document.createElement('aside');panel.className='analytics-choice';panel.setAttribute('data-analytics-ignore','');panel.setAttribute('aria-label','Optional analytics');
  const text=document.createElement('p');text.textContent='Optional statistics: page views, clicks, visible time and approximate city/country. No visitor ID or browsing history.';
  const allow=document.createElement('button');allow.type='button';allow.textContent='Allow statistics';
  const decline=document.createElement('button');decline.type='button';decline.textContent='No thanks';
  const privacy=document.createElement('a');privacy.href='/analytics-privacy';privacy.textContent='Privacy details';
  panel.append(text,allow,decline,privacy);document.body.appendChild(panel);
  const preferences=document.createElement('button');preferences.type='button';preferences.className='analytics-preferences';preferences.textContent='Analytics preferences';preferences.setAttribute('data-analytics-ignore','');document.body.appendChild(preferences);
  function choose(value){choice=value;try{localStorage.setItem(key,value);}catch{}if(value==='yes')start();else stop();panel.hidden=true;}
  allow.addEventListener('click',()=>choose('yes'));decline.addEventListener('click',()=>choose('no'));
  preferences.addEventListener('click',()=>{panel.hidden=false;allow.textContent=choice==='yes'?'Keep statistics on':'Allow statistics';decline.textContent=choice==='yes'?'Turn statistics off':'No thanks';});
  panel.hidden=!!choice;if(choice==='yes')start();
})();
