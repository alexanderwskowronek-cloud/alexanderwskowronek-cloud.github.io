/* Möwe-Sync: speichert pro Paar genau einen verschlüsselten Stand (Ende-zu-Ende, AES-GCM im Browser).
   Der Worker sieht nur eine zufällige ID und unlesbare Bytes. Kein Login, keine Personendaten, keine Logs der Inhalte.
   API:  GET /v1/<id>  -> 200 Bytes | 404      PUT /v1/<id> (Body = Bytes, max. 64 KB) -> 204
   <id> = 64 Hex-Zeichen (256 Bit Zufall, steht nur im verschlüsselten App-Bundle). */
const MAX = 64 * 1024;
const ID = /^\/v1\/([0-9a-f]{64})$/;

function cors(req, env) {
  const origin = req.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "https://larkminds.com").split(",").map(s => s.trim());
  const h = { "Vary": "Origin", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (allowed.includes(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Methods"] = "GET, PUT, OPTIONS";
    h["Access-Control-Allow-Headers"] = "Content-Type";
    h["Access-Control-Max-Age"] = "86400";
  }
  return h;
}
const res = (status, headers, body = null) => new Response(body, { status, headers });

export default {
  async fetch(req, env) {
    const h = cors(req, env);
    if (req.method === "OPTIONS") return res(204, h);
    const m = new URL(req.url).pathname.match(ID);
    if (!m) return res(404, h);
    const key = "s:" + m[1];

    if (req.method === "GET") {
      const v = await env.MOEWE.get(key, "arrayBuffer");
      return v ? res(200, { ...h, "Content-Type": "application/octet-stream" }, v) : res(404, h);
    }
    if (req.method === "PUT") {
      const len = +(req.headers.get("Content-Length") || 0);
      if (len > MAX) return res(413, h);
      const buf = await req.arrayBuffer();
      if (buf.byteLength < 29 || buf.byteLength > MAX) return res(400, h); // IV 12 + Tag 16 + mind. 1 Byte
      await env.MOEWE.put(key, buf);
      return res(204, h);
    }
    return res(405, { ...h, "Allow": "GET, PUT, OPTIONS" });
  }
};
