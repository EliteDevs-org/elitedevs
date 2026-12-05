(function () {
  if (window.__eliteDevsAnalytics) return;
  window.__eliteDevsAnalytics = true;
  if (!['elitedevs.org', 'www.elitedevs.org'].includes(location.hostname)) return;
  if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true) return;
  if (/^\/developer(?:\.html)?\/?$/.test(location.pathname)) return;
  if (/^\/(focus-blocker|tab-sorter-pro|human-doc-typer)\/(chromewebstore|edgeaddons)\/?$/.test(location.pathname)) return;

  const products = {
    iicmneboehhnamjbbnfblejfgemgihnd: 'tab-sorter-pro',
    jnogomlcblccgnpnodfgeecahhpcfaod: 'human-doc-typer',
    dlbjkoeipepfliekbhiojgalkbdhhogi: 'focus-blocker',
    knijhblmdgkokapjnghamplmlpmiohpm: 'tab-sorter-pro',
    ifkmhllgkeemkllfmphclanamonaaefd: 'human-doc-typer',
    blbdfgcopalolnckkhfbdnnfpmaillpl: 'focus-blocker',
  };
  const chromeIds = new Set(['iicmneboehhnamjbbnfblejfgemgihnd','jnogomlcblccgnpnodfgeecahhpcfaod','dlbjkoeipepfliekbhiojgalkbdhhogi']);
  function send(endpoint, payload) {
    const body = JSON.stringify(payload);
    try { if (navigator.sendBeacon?.(endpoint, new Blob([body], {type:'application/json'}))) return; } catch {}
    try { Promise.resolve(fetch(endpoint, {method:'POST', headers:{'content-type':'application/json'}, body, keepalive:true})).catch(() => {}); } catch {}
  }
  const source = new URL(location.href).searchParams.get('source');
  send('/api/website-visit', {path: location.pathname.slice(0,120), source: Object.values(products).includes(source) ? source : 'website'});

  function click(event) {
    if (event.type === 'auxclick' ? event.button !== 1 : event.button !== 0) return;
    const anchor = (event.target?.closest ? event.target : event.target?.parentElement)?.closest('a[href]');
    if (!anchor || anchor.hasAttribute('download')) return;
    let url;
    try { url = new URL(anchor.href, location.href); } catch { return; }
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return;
    const store = ['chromewebstore.google.com','chrome.google.com'].includes(url.hostname) ? 'chrome'
      : url.hostname === 'microsoftedge.microsoft.com' ? 'edge' : null;
    if (!store || !url.pathname.includes('/detail/')) return;
    const id = url.pathname.split('/').filter(Boolean).pop();
    if (!Object.hasOwn(products,id) || chromeIds.has(id) !== (store === 'chrome')) return;
    // Redirect links count themselves; this covers any remaining direct store links.
    send('/api/extension-click', {extension:products[id],store,client_timestamp:new Date().toISOString(),path:`/${products[id]}/${store === 'chrome' ? 'chromewebstore' : 'edgeaddons'}`});
  }
  document.addEventListener('click', click, true);
  document.addEventListener('auxclick', click, true);
})();
