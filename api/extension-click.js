const MAX_BODY_BYTES = 4096;
const timeout = Number(process.env.EXTENSION_CLICK_TIMEOUT_MS || 900);
const RECEIVER_TIMEOUT_MS = Number.isFinite(timeout) && timeout > 0
  ? Math.min(2000, Math.max(100, Math.trunc(timeout)))
  : 900;

const extensions = new Map([
  ["focus-blocker", "Focus Blocker (DNR Redirect)"],
  ["tab-sorter-pro", "Tab Sorter Pro"],
  ["human-doc-typer", "HumanDocTyper"],
]);

function parseBody(req) {
  let body = req.body;
  if (Number(header(req, "content-length")) > MAX_BODY_BYTES) {
    throw new RangeError("payload_too_large");
  }

  if (Buffer.isBuffer(body)) {
    if (body.length > MAX_BODY_BYTES) throw new RangeError("payload_too_large");
    body = JSON.parse(body.toString("utf8"));
  } else if (typeof body === "string") {
    if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) throw new RangeError("payload_too_large");
    body = JSON.parse(body);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new TypeError("invalid_payload");
  }
  if (Buffer.byteLength(JSON.stringify(body), "utf8") > MAX_BODY_BYTES) {
    throw new RangeError("payload_too_large");
  }
  return body;
}

function header(req, name) {
  const value = (req.headers || {})[name.toLowerCase()];
  return Array.isArray(value) ? value[0] : value || "";
}

function originAllowed(req) {
  const origin = header(req, "origin");
  const configured = process.env.ALLOWED_ORIGINS || process.env.ALLOWED_ORIGIN;
  const allowed = (configured || "https://elitedevs.org,https://www.elitedevs.org")
    .split(",").map((value) => value.trim()).filter(Boolean);
  return !origin || allowed.includes(origin);
}

function safePath(value) {
  if (!value) return "";
  const path = value.trim().split(/[?#]/, 1)[0];
  if (!path.startsWith("/") || path.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(path)) {
    throw new TypeError("invalid_path");
  }
  return new URL(path, "https://elitedevs.org").pathname.slice(0, 120);
}

module.exports = async function handler(req, res) {
  res.setHeader("cache-control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "method_not_allowed" });
  }
  if (!originAllowed(req)) {
    return res.status(403).json({ error: "origin_not_allowed" });
  }

  let rawPayload;
  try {
    rawPayload = parseBody(req);
  } catch (error) {
    const tooLarge = error instanceof RangeError;
    const invalidPayload = error instanceof TypeError;
    return res.status(tooLarge ? 413 : 400).json({
      error: tooLarge ? "payload_too_large" : invalidPayload ? "invalid_payload" : "invalid_json",
    });
  }

  const extension = typeof rawPayload.extension === "string" && rawPayload.extension.length <= 64
    ? rawPayload.extension.trim().toLowerCase() : "";
  if (!extensions.has(extension)) {
    return res.status(422).json({ error: "unknown_extension" });
  }

  const store = rawPayload.store === undefined ? "chrome"
    : typeof rawPayload.store === "string" && rawPayload.store.length <= 16
      ? rawPayload.store.trim().toLowerCase() : "";
  if (store !== "chrome" && store !== "edge") {
    return res.status(422).json({ error: "unknown_store" });
  }

  for (const [field, limit] of [["path", 512], ["client_timestamp", 64]]) {
    if (rawPayload[field] !== undefined && (typeof rawPayload[field] !== "string" || rawPayload[field].length > limit)) {
      return res.status(422).json({ error: "invalid_payload" });
    }
  }

  let path;
  let clientTimestamp = null;
  try {
    path = safePath(rawPayload.path || "");
    if (rawPayload.client_timestamp) clientTimestamp = new Date(rawPayload.client_timestamp).toISOString();
  } catch {
    return res.status(422).json({ error: "invalid_path" });
  }

  // Keep the receiver's legacy schema; store-specific totals need receiver support.
  const event = {
    extension,
    extension_name: extensions.get(extension),
    clicked_at: new Date().toISOString(),
    client_timestamp: clientTimestamp,
    path,
    ip: "unknown",
    location: { city: "", region: "", country: "" },
    user_agent: "",
  };

  const receiverUrl = process.env.RECEIVER_EXTENSION_CLICK_URL;
  if (!receiverUrl) {
    return res.status(202).json({ accepted: true, stored: false });
  }

  const headers = {
    "content-type": "application/json",
    "x-forwarded-by": "vercel-extension-click-broker",
  };

  if (process.env.RECEIVER_TOKEN) {
    headers["x-receiver-token"] = process.env.RECEIVER_TOKEN;
  }

  try {
    const response = await fetch(receiverUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(RECEIVER_TIMEOUT_MS),
    });

    return res.status(202).json({ accepted: true, stored: response.ok });
  } catch {
    return res.status(202).json({ accepted: true, stored: false });
  }
};
