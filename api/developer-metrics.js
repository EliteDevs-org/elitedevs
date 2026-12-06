const MAX_BODY_BYTES = 4096;
const timeout = Number(process.env.DEVELOPER_METRICS_TIMEOUT_MS || 5000);
const METRICS_TIMEOUT_MS = Number.isFinite(timeout) && timeout > 0
  ? Math.min(10000, Math.max(100, Math.trunc(timeout)))
  : 5000;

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

module.exports = async function handler(req, res) {
  res.setHeader("cache-control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({
      error: "method_not_allowed",
      message: "Only POST is supported.",
    });
  }
  if (!originAllowed(req)) {
    return res.status(403).json({ error: "origin_not_allowed" });
  }

  let body;
  try {
    body = parseBody(req);
  } catch (error) {
    const tooLarge = error instanceof RangeError;
    const invalidPayload = error instanceof TypeError;
    return res.status(tooLarge ? 413 : 400).json({
      error: tooLarge ? "payload_too_large" : invalidPayload ? "invalid_payload" : "invalid_json",
      message: tooLarge ? "Request payload is too large." : "Request payload must be a JSON object.",
    });
  }

  if (body.export !== undefined && typeof body.export !== 'boolean') {
    return res.status(400).json({ error: 'invalid_export' });
  }
  const exportRequested = body.export === true;
  const configuredPassword = process.env.DEVELOPER_PASSWORD;
  if (!configuredPassword) {
    return res.status(503).json({
      configured: false,
      error: "analytics_not_configured",
      message: "Developer dashboard is unavailable because its password is not configured.",
    });
  }

  const submittedPassword = typeof body.password === "string" && body.password.length <= 1024 ? body.password : "";
  if (submittedPassword !== configuredPassword) {
    return res.status(401).json({
      error: "unauthorized",
      message: "Invalid dashboard password.",
    });
  }

  const receiverUrl = process.env.RECEIVER_DEVELOPER_METRICS_URL;
  if (!receiverUrl) {
    return res.status(503).json({
      configured: false,
      error: "analytics_not_configured",
      message: "Click analytics are unavailable because the metrics receiver is not configured.",
    });
  }

  const headers = {
    "content-type": "application/json",
    "x-forwarded-by": "vercel-developer-dashboard-broker",
  };

  if (process.env.RECEIVER_TOKEN) {
    headers["x-receiver-token"] = process.env.RECEIVER_TOKEN;
  }

  try {
    const response = await fetch(receiverUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(exportRequested ? { password: submittedPassword, export: true } : { password: submittedPassword }),
      signal: AbortSignal.timeout(METRICS_TIMEOUT_MS),
    });

    if (!response.ok) {
      return res.status(502).json({
        error: "upstream_error",
        message: "Metrics receiver rejected the request.",
      });
    }

    if (exportRequested) {
      if (response.headers.get("content-type")?.split(";")[0] !== "application/zip") {
        return res.status(502).json({ error: "export_unavailable", message: "The receiver does not support full analytics export." });
      }
      const zip = Buffer.from(await response.arrayBuffer());
      // The receiver stores 8 MB total; allow modest ZIP/JSONL overhead.
      if (zip.length > 10_000_000) {
        return res.status(502).json({ error: "export_too_large", message: "Analytics export exceeds the supported size." });
      }
      const date = new Date().toISOString().slice(0, 10);
      res.setHeader("content-type", "application/zip");
      res.setHeader("content-disposition", `attachment; filename="elitedevs-analytics-${date}.zip"`);
      res.setHeader("x-content-type-options", "nosniff");
      return res.status(200).end(zip);
    }
    const payload = await response.json().catch(() => ({}));
    return res.status(200).json(payload);
  } catch {
    return res.status(502).json({
      error: "upstream_unreachable",
      message: "Unable to reach the metrics receiver service.",
    });
  }
};
