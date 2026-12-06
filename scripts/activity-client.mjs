// Shared, bundled collector. Callers must respect applicable privacy requirements and opt-outs.
export function createActivityTracker({send, page, source, product = '', version = '', doc = document, win = window, clock = () => performance.now(), uuid = () => crypto.randomUUID()}) {
  const viewId = uuid();
  let running = false, started = 0, visibleSince = null, visible = 0, timer;
  const currentVisible = () => Math.min(86400000, Math.round(visible + (visibleSince === null ? 0 : Math.max(0, clock() - visibleSince))));
  function emit(type, extra = {}) {
    if (!running) return;
    send({event_id:uuid(),view_id:viewId,event_type:type,page,source,product,version,
      visible_ms:currentVisible(),elapsed_ms:Math.min(86400000,Math.round(Math.max(0,clock()-started))),...extra});
  }
  function flush() { emit('page_time'); }
  function visibility() {
    if (doc.visibilityState === 'visible') { if (visibleSince === null) visibleSince = clock(); }
    else { if (visibleSince !== null) visible += Math.max(0,clock()-visibleSince); visibleSince = null; flush(); }
  }
  function hide() { if (visibleSince !== null) visible += Math.max(0,clock()-visibleSince); visibleSince = null; flush(); }
  function show() { if (doc.visibilityState === 'visible' && visibleSince === null) visibleSince = clock(); }
  function click(event) {
    if (event.type === 'auxclick' ? event.button !== 1 : event.button !== 0) return;
    const element = (event.target?.closest ? event.target : event.target?.parentElement)?.closest('a[href],button');
    if (!element || element.hasAttribute('download') || element.closest('[data-analytics-ignore]')) return;
    let target = '', type = 'button_click';
    if (element.tagName.toLowerCase() === 'a') {
      try {
        const url = new URL(element.href, win.location.href);
        if (url.username || url.password) return;
        if (url.protocol === 'https:' || url.origin === win.location.origin) target = (url.protocol === 'chrome-extension:' ? 'extension:' : url.origin) + url.pathname;
        else return;
      } catch { return; }
      type = 'link_click';
    }
    const control = (element.getAttribute('data-analytics-id') || element.id || (type === 'link_click' ? target : 'button')).slice(0,80);
    emit(type,{target:target.slice(0,180),control});
  }
  return {
    start() {
      if (running) return;
      running = true; started = clock(); visibleSince = doc.visibilityState === 'visible' ? clock() : null;
      doc.addEventListener('visibilitychange',visibility);
      doc.addEventListener('click',click,true); doc.addEventListener('auxclick',click,true);
      win.addEventListener('pagehide',hide); win.addEventListener('pageshow',show);
      timer = win.setInterval(() => { if (doc.visibilityState === 'visible') flush(); },30000);
      emit('page_view');
    },
    stop() {
      running = false; win.clearInterval(timer);
      doc.removeEventListener('visibilitychange',visibility);
      doc.removeEventListener('click',click,true); doc.removeEventListener('auxclick',click,true);
      win.removeEventListener('pagehide',hide); win.removeEventListener('pageshow',show);
    },
  };
}
