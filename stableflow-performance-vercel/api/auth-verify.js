import crypto from "node:crypto";
import { readTab, updateRow, appendRow } from "../lib/google.js";
import { findPerson, guardPost, json, sign, sessionCookie, hashCode } from "../lib/session.js";

const FAIL = () => json({ error: "That code didn't work. Check it, or request a new one." }, 401);

async function handle(req) {
  const bad = guardPost(req); if (bad) return bad;
  let email = "", code = "";
  try {
    const b = await req.json();
    email = String(b.email || "").trim().toLowerCase();
    code = String(b.code || "").replace(/\D/g, "");
  } catch {}
  if (!email || code.length !== 6) return FAIL();

  try {
    const { rows } = await readTab("AuthCodes", { fresh: true });
    const latest = rows.filter((r) => r.Email === email)
      .sort((a, b) => Date.parse(b.CreatedAt) - Date.parse(a.CreatedAt))[0];
    if (!latest || String(latest.Used).toUpperCase() === "TRUE") return FAIL();
    if (Date.parse(latest.ExpiresAt) < Date.now()) return FAIL();
    const attempts = Number(latest.Attempts) || 0;
    if (attempts >= 5) return FAIL();

    // Count the attempt before checking it, so rapid guesses still burn the limit.
    await updateRow("AuthCodes", latest._row, { Attempts: attempts + 1 });
    const want = Buffer.from(String(latest.CodeHash), "hex");
    const got = Buffer.from(hashCode(email, code), "hex");
    if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return FAIL();

    await updateRow("AuthCodes", latest._row, { Used: "TRUE" });
    const person = await findPerson(email, { fresh: true });
    if (!person || !person.active) return FAIL();

    const privileged = person.access !== "employee";
    const ttl = privileged ? 4 * 3600 : 12 * 3600;
    const now = Math.floor(Date.now() / 1000);
    const token = sign({ sub: person.email, iat: now, exp: now + ttl });
    await appendRow("AuditLog", { Time: new Date().toISOString(), Actor: person.email, Action: "login", Detail: person.access });
    return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(token, ttl) });
  } catch (e) {
    console.error("auth-verify failed:", e.message);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
}

export default { fetch: handle };
