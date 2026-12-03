const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8"
};

const TTL_MS = 30000;

export default async function handler(req, res) {
  for (const [k, v] of Object.entries(CORS)) {
    res.setHeader(k, v);
  }

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  const dbUrl = process.env.FIREBASE_DB_URL;
  if (!dbUrl) {
    return res.status(500).json({ error: "Falta FIREBASE_DB_URL" });
  }

  const base = dbUrl.replace(/\/+$/, "");
  const ahora = Date.now();

  try {
    if (req.method === "POST") {
      let body = req.body;
      if (typeof body === "string") {
        body = JSON.parse(body || "{}");
      }
      const rawId = body && typeof body.id === "string" ? body.id.trim().slice(0, 64) : "";
      if (rawId) {
        const safeId = encodeURIComponent(rawId);
        await fetch(`${base}/presencia/${safeId}.json`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(ahora)
        });
      }
    }

    const snapRes = await fetch(`${base}/presencia.json`);
    const data = snapRes.ok ? await snapRes.json() : null;

    let count = 0;
    if (data && typeof data === "object") {
      for (const [id, t] of Object.entries(data)) {
        if (typeof t === "number" && ahora - t <= TTL_MS) {
          count++;
        } else if (typeof t === "number") {
          fetch(`${base}/presencia/${encodeURIComponent(id)}.json`, { method: "DELETE" }).catch(() => {});
        }
      }
    }

    return res.status(200).json({ count });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
