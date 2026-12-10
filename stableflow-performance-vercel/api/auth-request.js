import crypto from "node:crypto";
import { readTab, appendRow } from "../lib/google.js";
import { findPerson, guardPost, json, hashCode } from "../lib/session.js";
import { sendMail, codeEmail } from "../lib/mail.js";

async function handle(req) {
  const bad = guardPost(req); if (bad) return bad;
  let email = "";
  try { email = String((await req.json()).email || "").trim().toLowerCase(); } catch {}
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Enter a valid email address." }, 400);

  // Same answer whether or not the email is on the roster, so nobody can probe who works here.
  const ok = json({ ok: true });
  try {
    const person = await findPerson(email, { fresh: true });
    if (!person || !person.active) return ok;

    const { rows } = await readTab("AuthCodes", { fresh: true });
    const mine = rows.filter((r) => r.Email === email);
    const now = Date.now();
    if (mine.some((r) => now - Date.parse(r.CreatedAt) < 45000)) return ok;
    if (mine.filter((r) => now - Date.parse(r.CreatedAt) < 3600000).length >= 5) return ok;

    const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
    await appendRow("AuthCodes", {
      Email: email, CodeHash: hashCode(email, code),
      ExpiresAt: new Date(now + 10 * 60000).toISOString(),
      Attempts: 0, Used: "FALSE", CreatedAt: new Date(now).toISOString()
    });
    await sendMail({ to: email, ...codeEmail(person.name, code) });
  } catch (e) {
    console.error("auth-request failed:", e.message);
    return json({ error: "We couldn't send your code right now. Please try again in a minute." }, 500);
  }
  return ok;
}

export default { fetch: handle };
