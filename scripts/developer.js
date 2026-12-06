(function () {
  const sessionKey = "elitedevs_developer_password";
  const lock = document.getElementById("developer-lock");
  const dashboard = document.getElementById("developer-dashboard");
  const form = document.getElementById("developer-login");
  const passwordInput = document.getElementById("developer-password");
  const loginStatus = document.getElementById("developer-login-status");
  const dashboardStatus = document.getElementById("developer-dashboard-status");
  const refreshButton = document.getElementById("developer-refresh");
  const lockButton = document.getElementById("developer-lock-button");
  const downloadButton = document.getElementById("developer-download");
  const downloadStatus = document.getElementById("developer-download-status");
  let downloadController;
  const recentClicksBody = document.getElementById("recent-clicks-body");

  function getPassword() {
    return sessionStorage.getItem(sessionKey) || "";
  }

  function setStatus(node, message) {
    if (node) {
      node.textContent = message || "";
    }
  }

  function formatTime(value) {
    if (!value) {
      return "-";
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return String(value);
    }

    return date.toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function extensionLabel(value) {
    if (value === "focus-blocker") {
      return "Focus Blocker";
    }

    if (value === "tab-sorter-pro") {
      return "Tab Sorter Pro";
    }

    if (value === "human-doc-typer") {
      return "HumanDocTyper";
    }

    return value || "-";
  }

  function duration(ms) {
    if (!Number.isFinite(ms)) return 'Unavailable';
    const seconds=Math.max(0,Math.round(ms/1000));
    return seconds<60 ? `${seconds}s` : `${Math.floor(seconds/60)}m ${seconds%60}s`;
  }

  function textRow(body,values) {
    const row=document.createElement('tr');
    for(const value of values){const cell=document.createElement('td');cell.textContent=String(value);row.appendChild(cell);}
    body.appendChild(row);
  }

  function renderActivity(activity) {
    document.getElementById('metric-activity-views').textContent=activity?.views ?? 'Unavailable';
    document.getElementById('metric-activity-clicks').textContent=activity?.link_clicks ?? 'Unavailable';
    document.getElementById('metric-visible-time').textContent=activity ? duration(activity.views ? activity.visible_ms/activity.views : 0) : 'Unavailable';
    const recent=document.getElementById('activity-body'),times=document.getElementById('page-time-body'),links=document.getElementById('activity-links-body');
    recent.replaceChildren();times.replaceChildren();links.replaceChildren();
    if(!activity){textRow(recent,['Receiver update required.','','','','']);textRow(times,['Receiver update required.','','','']);textRow(links,['Receiver update required.','']);return;}
    for(const event of activity.recent||[]){
      const location=[event.location?.city,event.location?.country].filter(Boolean).join(', ')||'Unavailable';
      const action=event.event_type==='page_view'?'Page opened':`${event.event_type==='link_click'?'Link':'Button'}: ${event.target||event.control||'Unknown'}`;
      textRow(recent,[formatTime(event.occurred_at),`${event.page}${event.version?' · v'+event.version:''}`,action,location,duration(event.visible_ms)]);
    }
    if(!recent.children.length)textRow(recent,['No detailed activity recorded yet.','','','','']);
    for(const [page,value] of Object.entries(activity.by_page||{}).sort((a,b)=>b[1].views-a[1].views))textRow(times,[page,value.views,duration(value.views?value.visible_ms/value.views:0),duration(value.views?value.elapsed_ms/value.views:0)]);
    if(!times.children.length)textRow(times,['No page timings recorded yet.','','','']);
    for(const [target,count] of Object.entries(activity.by_link||{}).sort((a,b)=>b[1]-a[1]))textRow(links,[target,count]);
    if(!links.children.length)textRow(links,['No detailed link clicks recorded yet.','']);
  }

  function renderMetrics(metrics) {
    renderActivity(metrics.activity);
    const archive = document.getElementById('archive-body');
    if (archive) {
      archive.replaceChildren();
      const days = metrics.archived_website_views_by_day;
      if (!days) textRow(archive, ['Receiver update required.', '']);
      else {
        for (const [day, count] of Object.entries(days).sort((a,b)=>b[0].localeCompare(a[0]))) textRow(archive, [day, count]);
        if (!archive.children.length) textRow(archive, ['No archived visits yet.', '']);
      }
    }
    const byExtension = metrics.by_extension || {};
    document.getElementById("metric-total-clicks").textContent = metrics.total_clicks ?? 0;
    document.getElementById("metric-focus-clicks").textContent = byExtension["focus-blocker"] ?? 0;
    document.getElementById("metric-tab-clicks").textContent = byExtension["tab-sorter-pro"] ?? 0;
    document.getElementById("metric-human-doc-clicks").textContent = byExtension["human-doc-typer"] ?? 0;
    document.getElementById("metric-latest-click").textContent = formatTime(metrics.latest_click);
    document.getElementById('metric-pageviews').textContent = Number.isFinite(metrics.total_pageviews) ? metrics.total_pageviews : 'Unavailable';
    document.getElementById('metric-chrome-clicks').textContent = Number.isFinite(metrics.by_store?.chrome) ? metrics.by_store.chrome : 'Unavailable';
    document.getElementById('metric-edge-clicks').textContent = Number.isFinite(metrics.by_store?.edge) ? metrics.by_store.edge : 'Unavailable';
    const links = document.getElementById('link-clicks-body');
    links.replaceChildren();
    for (const extension of ['focus-blocker', 'tab-sorter-pro', 'human-doc-typer']) {
      for (const [route, store] of [['chromewebstore', 'Chrome Web Store'], ['edgeaddons', 'Microsoft Edge Add-ons']]) {
        const path = `/${extension}/${route}`;
        const row = document.createElement('tr');
        for (const value of [extensionLabel(extension), store]) {
          const cell = document.createElement('td'); cell.textContent = value; row.appendChild(cell);
        }
        const linkCell = document.createElement('td'), link = document.createElement('a');
        link.href = path; link.textContent = `elitedevs.org${path}`; linkCell.appendChild(link); row.appendChild(linkCell);
        const count = document.createElement('td');
        count.textContent = Number.isFinite(metrics.by_link?.[path]) ? String(metrics.by_link[path]) : 'Unavailable';
        row.appendChild(count); links.appendChild(row);
      }
    }
    const pages = document.getElementById('pageviews-body');
    pages.replaceChildren();
    const pageRows = Object.entries(metrics.by_path || {}).sort((a,b) => b[1]-a[1]);
    for (const [path, count] of pageRows) {
      const row = document.createElement('tr');
      for (const value of [path, count]) { const cell=document.createElement('td');cell.textContent=String(value);row.appendChild(cell); }
      pages.appendChild(row);
    }
    if (!pageRows.length) { const row=document.createElement('tr'), cell=document.createElement('td');cell.colSpan=2;cell.textContent=Number.isFinite(metrics.total_pageviews)?'No website views recorded yet.':'Website counts need the receiver update.';row.appendChild(cell);pages.appendChild(row); }

    const recentClicks = Array.isArray(metrics.recent_clicks) ? metrics.recent_clicks : [];
    if (recentClicks.length === 0) {
      recentClicksBody.replaceChildren();
      const row=document.createElement('tr'), cell=document.createElement('td');cell.colSpan=3;cell.textContent='No extension clicks recorded yet.';row.appendChild(cell);recentClicksBody.appendChild(row);
      return;
    }

    recentClicksBody.replaceChildren();
    for(const click of recentClicks) {
      const row=document.createElement('tr');
      const store=click.store==='edge'?'Edge':click.store==='chrome'?'Chrome':'Not recorded';
      for(const value of [formatTime(click.clicked_at||click.time),extensionLabel(click.extension),store]) {const cell=document.createElement('td');cell.textContent=String(value);row.appendChild(cell);}
      recentClicksBody.appendChild(row);
    }
  }

  async function loadMetrics(password) {
    setStatus(dashboardStatus, "Loading metrics...");
    const response = await fetch("/api/developer-metrics", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.message || "Unable to load dashboard metrics.");
    }

    renderMetrics(payload.metrics || payload);
    setStatus(dashboardStatus, `Last updated ${formatTime(new Date().toISOString())}`);
  }

  async function unlock(password) {
    await loadMetrics(password);
    sessionStorage.setItem(sessionKey, password);
    lock.hidden = true;
    dashboard.hidden = false;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const password = passwordInput.value.trim();
    if (!password) {
      return;
    }

    setStatus(loginStatus, "Checking password...");
    try {
      await unlock(password);
      passwordInput.value = "";
      setStatus(loginStatus, "");
    } catch (error) {
      sessionStorage.removeItem(sessionKey);
      setStatus(loginStatus, error.message);
    }
  });

  refreshButton.addEventListener("click", async () => {
    try {
      await loadMetrics(getPassword());
    } catch (error) {
      setStatus(dashboardStatus, error.message);
    }
  });

  downloadButton?.addEventListener("click", async () => {
    const password = getPassword();
    if (!password || downloadController) return;
    const controller = new AbortController();
    downloadController = controller;
    downloadButton.disabled = true;
    setStatus(downloadStatus, "Preparing full analytics download...");
    try {
      const response = await fetch("/api/developer-metrics", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password, export: true }),
        signal: controller.signal,
        cache: "no-store",
      });
      if (!response.ok || response.headers.get("content-type")?.split(";")[0] !== "application/zip") {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.message || "Full analytics export unavailable. Check the receiver update.");
      }
      const data = await response.blob();
      if (controller.signal.aborted || getPassword() !== password) return;
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `elitedevs-analytics-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(link);
      try { link.click(); } finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
      setStatus(downloadStatus, "Analytics download started.");
    } catch (error) {
      if (!controller.signal.aborted) setStatus(downloadStatus, error.message || "Unable to download analytics.");
    } finally {
      downloadController = undefined;
      downloadButton.disabled = false;
    }
  });

  lockButton.addEventListener("click", () => {
    downloadController?.abort();
    setStatus(downloadStatus, "");
    sessionStorage.removeItem(sessionKey);
    dashboard.hidden = true;
    lock.hidden = false;
    passwordInput.focus();
  });

  const savedPassword = getPassword();
  if (savedPassword) {
    unlock(savedPassword).catch(() => {
      sessionStorage.removeItem(sessionKey);
      dashboard.hidden = true;
      lock.hidden = false;
    });
  }
})();
