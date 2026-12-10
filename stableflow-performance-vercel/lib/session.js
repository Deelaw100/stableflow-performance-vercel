import crypto from "node:crypto";
import { readTab } from "./google.js";

export const COOKIE = "sf_session";
const b64u = (b) => Buffer.from(b).toString("base64url");

export function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set to 32+ characters");
  return s;
}

export function sign(payload) {
  const h = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const p = b64u(JSON.stringify(payload));
  const s = crypto.createHmac("sha256", secret()).update(h + "." + p).digest("base64url");
  return `${h}.${p}.${s}`;
}

export function verify(token) {
  try {
    const [h, p, s] = String(token).split(".");
    if (!h || !p || !s) return null;
    const want = crypto.createHmac("sha256", secret()).update(h + "." + p).digest();
    const got = Buffer.from(s, "base64url");
    if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return null;
    const d = JSON.parse(Buffer.from(p, "base64url").toString());
    if (!d.exp || d.exp < Math.floor(Date.now() / 1000)) return null;
    return d;
  } catch { return null; }
}

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers }
  });

export const sessionCookie = (token, maxAge) =>
  `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

// POST + JSON only. A cross-site form cannot send this, which blocks CSRF.
export function guardPost(req) {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!(req.headers.get("content-type") || "").includes("application/json")) return json({ error: "Bad request" }, 400);
  return null;
}

const ACTIVE = ["yes", "true", "y", "1", "active"];
const norm = (v) => String(v || "").trim().toLowerCase();

export async function getRoster({ fresh = false } = {}) {
  const { rows } = await readTab("Roster", { fresh });
  return rows
    .filter((r) => r.Name && r.Email)
    .map((r) => {
      const a = norm(r.Access);
      return {
        name: String(r.Name).trim(), role: r.Role || "", dept: r.Department || "",
        tier: r.Tier || "", lead: r["Direct Lead"] || "", email: norm(r.Email),
        active: ACTIVE.includes(norm(r.Active)),
        access: a === "admin" ? "admin" : a === "hr" ? "hr" : "employee",
        added: r.Added || ""
      };
    });
}

export async function findPerson(email, opts) {
  const e = norm(email);
  return (await getRoster(opts)).find((p) => p.email === e) || null;
}

// Every protected endpoint starts here. The role is re-read from the Roster
// on each request, so removing someone locks them out within seconds.
export async function getUser(req) {
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`));
  if (!m) return null;
  const d = verify(m[1]);
  if (!d) return null;
  const p = await findPerson(d.sub);
  return p && p.active ? p : null;
}

export const requireRole = (user, ...roles) => user && roles.includes(user.access);

export const hashCode = (email, code) =>
  crypto.createHmac("sha256", secret()).update(`${email}:${code}`).digest("hex");
