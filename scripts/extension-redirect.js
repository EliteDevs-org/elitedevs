(function () {
  const extensions = {
    "focus-blocker": {
      name: "Focus Blocker (DNR Redirect)",
      url: "https://chromewebstore.google.com/detail/dlbjkoeipepfliekbhiojgalkbdhhogi?utm_source=item-share-cb",
    },
    "tab-sorter-pro": {
      name: "Tab Sorter Pro",
      url: "https://chromewebstore.google.com/detail/tab-sorter-pro/iicmneboehhnamjbbnfblejfgemgihnd?utm_source=item-share-cb",
    },
    "human-doc-typer": {
      name: "HumanDocTyper",
      url: "https://chromewebstore.google.com/detail/human-doc-typer/jnogomlcblccgnpnodfgeecahhpcfaod",
    },
  };

  const pathParts = window.location.pathname.split("/").filter(Boolean);
  const extensionId = pathParts[0] || "";
  const extension = Object.hasOwn(extensions, extensionId) ? extensions[extensionId] : null;
  const store = pathParts[1] === 'chromewebstore' ? 'chrome' : pathParts[1] === 'edgeaddons' ? 'edge' : null;
  const edgeUrls = {
    'tab-sorter-pro':'https://microsoftedge.microsoft.com/addons/detail/knijhblmdgkokapjnghamplmlpmiohpm',
    'human-doc-typer':'https://microsoftedge.microsoft.com/addons/detail/ifkmhllgkeemkllfmphclanamonaaefd',
    'focus-blocker':'https://microsoftedge.microsoft.com/addons/detail/blbdfgcopalolnckkhfbdnnfpmaillpl'
  };
  const status = document.getElementById("redirect-status");

  function redirectNow(targetUrl) {
    window.location.replace(targetUrl);
  }

  if (!extension || !store || pathParts.length !== 2) {
    if (status) {
      status.textContent = "Unknown extension link.";
    }
    return;
  }

  const targetUrl = store === 'edge' ? edgeUrls[extensionId] : extension.url;
  const manual = document.getElementById('redirect-manual');
  if (manual) { manual.href = targetUrl; manual.hidden = false; }
  if (status) status.textContent = `Opening ${extension.name} in ${store === 'chrome' ? 'Chrome Web Store' : 'Edge Add-ons'}…`;
  if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true) { redirectNow(targetUrl); return; }

  const payload = JSON.stringify({
    extension: extensionId,
    store,
    extension_name: extension.name,
    client_timestamp: new Date().toISOString(),
    path: window.location.pathname,
  });

  const fallback = window.setTimeout(() => redirectNow(targetUrl), 350);

  try {
    if (navigator.sendBeacon) {
      const accepted = navigator.sendBeacon(
        "/api/extension-click",
        new Blob([payload], { type: "application/json" })
      );
      if (accepted) {
        window.clearTimeout(fallback);
        window.setTimeout(() => redirectNow(targetUrl), 75);
        return;
      }
    }

    fetch("/api/extension-click", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payload,
      keepalive: true,
    }).then(() => {
      window.clearTimeout(fallback);
      redirectNow(targetUrl);
    }, () => {
      window.clearTimeout(fallback);
      redirectNow(targetUrl);
    });
  } catch {
    window.clearTimeout(fallback);
    redirectNow(targetUrl);
  }
})();
