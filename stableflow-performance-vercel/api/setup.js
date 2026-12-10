import crypto from "node:crypto";
import { ensureTabs } from "../lib/google.js";
import { SCHEMA } from "../lib/schema.js";
import { json } from "../lib/session.js";

// One-time use. Open /api/setup?key=YOUR_SETUP_KEY once, then delete SETUP_KEY in Vercel.
async function handle(req) {
  const want = process.env.SETUP_KEY;
  if (!want) return json({ error: "Setup is switched off." }, 404);
  const got = new URL(req.url).searchParams.get("key") || "";
  const a = Buffer.from(got), b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return json({ error: "Not found" }, 404);
  try { return json({ ok: true, tabs: await ensureTabs(SCHEMA) }); }
  catch (e) { return json({ ok: false, error: e.message }, 500); }
}

export default { fetch: handle };
