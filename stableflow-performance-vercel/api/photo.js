import { getUser } from "../lib/session.js";
import { readPhoto } from "../lib/extra.js";

// Profile pictures. Any signed-in person can view them. The URL carries a version
// number, so the browser keeps each picture until someone uploads a new one.
async function handle(req) {
  if (req.method !== "GET") return new Response("Method not allowed", { status: 405 });
  const no = { "Cache-Control": "no-store" };
  try {
    const u = await getUser(req);
    if (!u) return new Response("Sign in", { status: 401, headers: no });
    const q = new URL(req.url).searchParams;
    const e = String(q.get("e") || "").trim().toLowerCase(), k = q.get("k");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || !["avatar", "banner"].includes(k)) return new Response("Bad request", { status: 400, headers: no });
    const buf = await readPhoto(e, k);
    if (!buf) return new Response("Not found", { status: 404, headers: no });
    const versioned = /^\d{6,}$/.test(q.get("v") || "");
    return new Response(buf, { status: 200, headers: {
      "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff",
      "Cache-Control": versioned ? "private, max-age=31536000, immutable" : "private, max-age=300"
    } });
  } catch (err) {
    console.error("photo failed:", err.message);
    return new Response("Error", { status: 500, headers: no });
  }
}

export default { fetch: handle };
