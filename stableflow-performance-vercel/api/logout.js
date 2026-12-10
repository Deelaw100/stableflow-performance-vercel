import { json, sessionCookie } from "../lib/session.js";

export default { fetch: () => json({ ok: true }, 200, { "Set-Cookie": sessionCookie("", 0) }) };
