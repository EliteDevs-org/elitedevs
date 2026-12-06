const assert = require("node:assert/strict");
const { test, beforeEach, afterEach } = require("node:test");

const envKeys = [
  "ALLOWED_ORIGINS", "ALLOWED_ORIGIN", "EXTENSION_CLICK_TIMEOUT_MS",
  "DEVELOPER_METRICS_TIMEOUT_MS", "DEVELOPER_PASSWORD", "RECEIVER_TOKEN",
  "RECEIVER_EXTENSION_CLICK_URL", "RECEIVER_DEVELOPER_METRICS_URL",
];
let previousEnv;
let previousFetch;
let calls;

beforeEach(() => {
  previousEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
  for (const key of envKeys) delete process.env[key];
  previousFetch = global.fetch;
  calls = [];
  stubFetch(() => { throw new Error("No network requests are permitted in these tests."); });
});

afterEach(() => {
  for (const key of envKeys) {
    if (previousEnv[key] === undefined) delete process.env[key];
    else process.env[key] = previousEnv[key];
  }
  global.fetch = previousFetch;
});

function stubFetch(responder) {
  global.fetch = async (...args) => {
    calls.push(args);
    return responder(...args);
  };
}

function load(endpoint) {
  const filename = require.resolve(`../api/${endpoint}.js`);
  delete require.cache[filename];
  return require(filename);
}

async function request(handler, body, headers = {}, method = "POST") {
  const res = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
    end(value) { this.body = value; return this; },
  };
  await handler({ method, headers, body }, res);
  assert.equal(res.headers["cache-control"], "no-store");
  return res;
}

test("both APIs reject malformed JSON and non-object payloads, including Buffers", async () => {
  for (const endpoint of ["extension-click", "developer-metrics"]) {
    const handler = load(endpoint);
    for (const body of [undefined, null, [], "null", "[]", "42", "{broken", Buffer.from("null"), Buffer.from("{broken")]) {
      const res = await request(handler, body);
      assert.equal(res.statusCode, 400, `${endpoint}: ${String(body)}`);
      assert.match(res.body.error, /^invalid_(json|payload)$/);
    }
  }
  assert.equal(calls.length, 0);
});

test("both APIs bound text, Buffer, parsed-object and declared request sizes", async () => {
  for (const endpoint of ["extension-click", "developer-metrics"]) {
    const handler = load(endpoint);
    for (const body of [" ".repeat(4097), Buffer.alloc(4097), { padding: "x".repeat(4096) }]) {
      const res = await request(handler, body);
      assert.equal(res.statusCode, 413);
      assert.equal(res.body.error, "payload_too_large");
    }
    assert.equal((await request(handler, {}, { "content-length": "4097" })).statusCode, 413);
  }
  assert.equal(calls.length, 0);
});

test("Edge clicks forward server-derived names and the minimal legacy receiver shape", async () => {
  process.env.RECEIVER_EXTENSION_CLICK_URL = "https://receiver.invalid/clicks";
  process.env.RECEIVER_TOKEN = "test-shared-token";
  stubFetch(() => ({ ok: true }));
  const res = await request(load("extension-click"), Buffer.from(JSON.stringify({
    extension: "human-doc-typer", store: "edge", extension_name: "Spoofed name",
    client_timestamp: "2026-12-05T12:00:00.000Z",
    path: "/extensions/../human-doc-typer?email=private@example.invalid#private",
  })), {
    origin: "https://elitedevs.org",
    "x-forwarded-for": "203.0.113.42", "cf-connecting-ip": "203.0.113.43",
    "x-vercel-ip-city": "%invalid", "x-vercel-ip-country": "NL", "user-agent": "Private browser details",
  });
  assert.equal(res.statusCode, 202);
  assert.deepEqual(res.body, { accepted: true, stored: true });
  assert.equal(calls.length, 1);
  const [url, options] = calls[0];
  assert.equal(url, "https://receiver.invalid/clicks");
  assert.equal(options.method, "POST");
  assert.equal(options.headers["x-receiver-token"], "test-shared-token");
  assert.ok(options.signal instanceof AbortSignal);
  const event = JSON.parse(options.body);
  assert.deepEqual(Object.keys(event).sort(), [
    "extension", "extension_name", "clicked_at", "client_timestamp", "path", "ip", "location", "user_agent",
  ].sort());
  assert.equal(event.extension, "human-doc-typer");
  assert.equal(event.extension_name, "HumanDocTyper");
  assert.equal(event.client_timestamp, "2026-12-05T12:00:00.000Z");
  assert.equal(event.path, "/human-doc-typer");
  assert.ok(Number.isFinite(Date.parse(event.clicked_at)));
  assert.equal(event.ip, "unknown");
  assert.deepEqual(event.location, { city: "", region: "", country: "" });
  assert.equal(event.user_agent, "");
  assert.doesNotMatch(options.body, /203\.0\.113|private|Private|Spoofed/);
});

test("all known extensions accept legacy clients without a store", async () => {
  process.env.RECEIVER_EXTENSION_CLICK_URL = "https://receiver.invalid/clicks";
  stubFetch(() => ({ ok: true }));
  const handler = load("extension-click");
  for (const [extension, name] of [
    ["focus-blocker", "Focus Blocker (DNR Redirect)"],
    ["tab-sorter-pro", "Tab Sorter Pro"], ["human-doc-typer", "HumanDocTyper"],
  ]) {
    const res = await request(handler, JSON.stringify({ extension, path: `/${extension}/chromewebstore` }));
    assert.equal(res.statusCode, 202);
    assert.equal(res.body.stored, true);
    assert.equal(JSON.parse(calls.at(-1)[1].body).extension_name, name);
  }
});

test("clicks reject unknown extensions/stores and excessive or non-string fields", async () => {
  const handler = load("extension-click");
  for (const body of [
    { extension: "other-extension" }, { extension: {} },
    { extension: "focus-blocker", store: "firefox" }, { extension: "focus-blocker", store: null },
    { extension: "focus-blocker", path: {} }, { extension: "focus-blocker", path: "/" + "x".repeat(512) },
    { extension: "focus-blocker", client_timestamp: "x".repeat(65) },
    { extension: "focus-blocker", client_timestamp: [] },
  ]) assert.equal((await request(handler, body)).statusCode, 422);
  assert.equal(calls.length, 0);
});

test("clicks reject unsafe paths and keep forwarded pathnames bounded", async () => {
  const handler = load("extension-click");
  for (const path of ["https://example.invalid/path", "//example.invalid/path", "/\\example.invalid", "/bad\u0000path"]) {
    const res = await request(handler, { extension: "focus-blocker", path });
    assert.equal(res.statusCode, 422);
    assert.equal(res.body.error, "invalid_path");
  }
  process.env.RECEIVER_EXTENSION_CLICK_URL = "https://receiver.invalid/clicks";
  stubFetch(() => ({ ok: true }));
  await request(handler, { extension: "focus-blocker", path: "/" + "a".repeat(200) + "?secret=yes#private" });
  const path = JSON.parse(calls[0][1].body).path;
  assert.equal(path.length, 120);
  assert.doesNotMatch(path, /[?#]/);
});

test("both APIs enforce supplied origins without adding CORS permissions", async () => {
  for (const endpoint of ["extension-click", "developer-metrics"]) {
    const handler = load(endpoint);
    for (const origin of ["https://other.invalid", "https://elitedevs.org.other.invalid", "null"]) {
      const res = await request(handler, {}, { origin });
      assert.equal(res.statusCode, 403);
      assert.equal(res.body.error, "origin_not_allowed");
      assert.equal(res.headers["access-control-allow-origin"], undefined);
    }
    process.env.ALLOWED_ORIGINS = "https://preview.invalid, https://other-preview.invalid";
    assert.notEqual((await request(handler, {}, { origin: "https://preview.invalid" })).statusCode, 403);
    assert.equal((await request(handler, {}, { origin: "https://elitedevs.org" })).statusCode, 403);
    delete process.env.ALLOWED_ORIGINS;
    process.env.ALLOWED_ORIGIN = "https://legacy-preview.invalid";
    assert.notEqual((await request(handler, {}, { origin: "https://legacy-preview.invalid" })).statusCode, 403);
    delete process.env.ALLOWED_ORIGIN;
    assert.notEqual((await request(handler, {}, { origin: "https://www.elitedevs.org" })).statusCode, 403);
  }
  assert.equal(calls.length, 0);
});

test("both APIs refuse methods other than POST", async () => {
  for (const endpoint of ["extension-click", "developer-metrics"]) {
    assert.equal((await request(load(endpoint), {}, {}, "GET")).statusCode, 405);
  }
  assert.equal(calls.length, 0);
});

test("an unconfigured click receiver accepts the event without claiming storage", async () => {
  const res = await request(load("extension-click"), { extension: "focus-blocker", store: "chrome" });
  assert.equal(res.statusCode, 202);
  assert.deepEqual(res.body, { accepted: true, stored: false });
  assert.equal(calls.length, 0);
});

test("rejected and unreachable click receivers do not block the click flow", async () => {
  process.env.RECEIVER_EXTENSION_CLICK_URL = "https://receiver.invalid/clicks";
  for (const responder of [() => ({ ok: false }), () => { throw new Error("receiver offline"); }]) {
    stubFetch(responder);
    const res = await request(load("extension-click"), { extension: "tab-sorter-pro", store: "edge" });
    assert.equal(res.statusCode, 202);
    assert.deepEqual(res.body, { accepted: true, stored: false });
  }
});

test("metrics reject invalid passwords before contacting or exposing the receiver", async () => {
  process.env.DEVELOPER_PASSWORD = "test-dashboard-secret";
  process.env.RECEIVER_DEVELOPER_METRICS_URL = "https://receiver.invalid/metrics";
  for (const password of [undefined, "wrong", {}, "x".repeat(1025)]) {
    const res = await request(load("developer-metrics"), { password });
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.error, "unauthorized");
    assert.doesNotMatch(JSON.stringify(res.body), /test-dashboard-secret|receiver\.invalid/);
  }
  assert.equal(calls.length, 0);
});

test("metrics without a dashboard password explicitly report unavailable configuration", async () => {
  const res = await request(load("developer-metrics"), { password: "anything" });
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.configured, false);
  assert.equal(res.body.error, "analytics_not_configured");
  assert.match(res.body.message, /password.*not configured/);
  assert.equal(res.body.metrics, undefined);
  assert.equal(calls.length, 0);
});

test("authenticated metrics without a receiver report unavailable instead of fabricated zeros", async () => {
  process.env.DEVELOPER_PASSWORD = "test-dashboard-secret";
  const handler = load("developer-metrics");
  assert.equal((await request(handler, { password: "wrong" })).statusCode, 401);
  const res = await request(handler, Buffer.from(JSON.stringify({ password: "test-dashboard-secret" })));
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.configured, false);
  assert.equal(res.body.error, "analytics_not_configured");
  assert.match(res.body.message, /receiver.*not configured/);
  assert.equal(res.body.metrics, undefined);
  assert.equal(calls.length, 0);
});

test("authenticated metrics preserve the existing receiver request and response contract", async () => {
  process.env.DEVELOPER_PASSWORD = "test-dashboard-secret";
  process.env.RECEIVER_DEVELOPER_METRICS_URL = "https://receiver.invalid/metrics";
  process.env.RECEIVER_TOKEN = "test-shared-token";
  const payload = { metrics: { total_clicks: 17, by_extension: { "focus-blocker": 17 } } };
  stubFetch(() => ({ ok: true, json: async () => payload }));
  const res = await request(load("developer-metrics"), JSON.stringify({ password: "test-dashboard-secret" }));
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, payload);
  assert.equal(calls.length, 1);
  const [url, options] = calls[0];
  assert.equal(url, "https://receiver.invalid/metrics");
  assert.equal(options.method, "POST");
  assert.equal(options.headers["x-receiver-token"], "test-shared-token");
  assert.deepEqual(JSON.parse(options.body), { password: "test-dashboard-secret" });
  assert.ok(options.signal instanceof AbortSignal);
});

test("metrics receiver failures report errors rather than sample data", async () => {
  process.env.DEVELOPER_PASSWORD = "test-dashboard-secret";
  process.env.RECEIVER_DEVELOPER_METRICS_URL = "https://receiver.invalid/metrics";
  for (const [responder, error] of [
    [() => ({ ok: false, json: async () => ({}) }), "upstream_error"],
    [() => { throw new Error("offline"); }, "upstream_unreachable"],
  ]) {
    stubFetch(responder);
    const res = await request(load("developer-metrics"), { password: "test-dashboard-secret" });
    assert.equal(res.statusCode, 502);
    assert.equal(res.body.error, error);
    assert.equal(res.body.metrics, undefined);
  }
});

test("receiver timeouts stay finite and bounded even with invalid environment values", async (t) => {
  const timeouts = [];
  t.mock.method(AbortSignal, "timeout", (ms) => {
    timeouts.push(ms);
    return new AbortController().signal;
  });
  process.env.RECEIVER_EXTENSION_CLICK_URL = "https://receiver.invalid/clicks";
  process.env.RECEIVER_DEVELOPER_METRICS_URL = "https://receiver.invalid/metrics";
  process.env.DEVELOPER_PASSWORD = "test-dashboard-secret";
  stubFetch(() => ({ ok: true, json: async () => ({ metrics: {} }) }));
  for (const [endpoint, envKey, maximum, fallback, body] of [
    ["extension-click", "EXTENSION_CLICK_TIMEOUT_MS", 2000, 900, { extension: "focus-blocker" }],
    ["developer-metrics", "DEVELOPER_METRICS_TIMEOUT_MS", 10000, 5000, { password: "test-dashboard-secret" }],
  ]) {
    for (const value of ["not-a-number", "-1", "Infinity", "999999", "0.5"]) {
      process.env[envKey] = value;
      await request(load(endpoint), body);
      const timeout = timeouts.at(-1);
      assert.ok(Number.isInteger(timeout) && timeout >= 100 && timeout <= maximum);
      if (["not-a-number", "-1", "Infinity"].includes(value)) assert.equal(timeout, fallback);
    }
  }
});


test("full analytics download requires the dashboard password and forwards the ZIP unmodified", async () => {
  process.env.DEVELOPER_PASSWORD = "test-dashboard-secret";
  process.env.RECEIVER_DEVELOPER_METRICS_URL = "https://receiver.invalid/metrics";
  process.env.RECEIVER_TOKEN = "test-shared-token";
  const handler = load("developer-metrics");
  const zip = Buffer.from([80,75,3,4,0,255,42]);
  stubFetch(() => new Response(zip, { headers: {"content-type": "application/zip"} }));
  assert.equal((await request(handler, { password: "wrong", export: true })).statusCode, 401);
  assert.equal((await request(handler, { password: "test-dashboard-secret", export: "true" })).statusCode, 400);
  assert.equal(calls.length, 0);
  const res = await request(handler, { password: "test-dashboard-secret", export: true });
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers["content-type"], "application/zip");
  assert.match(res.headers["content-disposition"], /^attachment; filename="elitedevs-analytics-.*\.zip"$/);
  assert.deepEqual(res.body, zip);
  assert.equal(calls.length, 1);
  assert.deepEqual(JSON.parse(calls[0][1].body), {password: "test-dashboard-secret", export: true});
  assert.equal(calls[0][1].headers["x-receiver-token"], "test-shared-token");
});

test("export reports old or failing receivers instead of downloading JSON as ZIP", async () => {
  process.env.DEVELOPER_PASSWORD = "test-dashboard-secret";
  process.env.RECEIVER_DEVELOPER_METRICS_URL = "https://receiver.invalid/metrics";
  const handler = load("developer-metrics");
  stubFetch(() => new Response(JSON.stringify({metrics: {}}), {headers: {"content-type": "application/json"}}));
  const result = await request(handler, {password: "test-dashboard-secret", export: true});
  assert.equal(result.statusCode, 502);
  assert.equal(result.body.error, "export_unavailable");
});
