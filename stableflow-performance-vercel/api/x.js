import { getUser, guardPost, json } from "../lib/session.js";
import { ACTIONS } from "../lib/handlers.js";
import { EXTRA } from "../lib/extra.js";

const ALL = { ...ACTIONS, ...EXTRA };

// vercel.json rewrites /api/x/<action> to /api/x?action=<action>.
// The path is used as a fallback so either form works.
async function handle(req) {
  const bad = guardPost(req); if (bad) return bad;
  const u = new URL(req.url);
  const action = u.searchParams.get("action") || u.pathname.replace(/^\/api\/x\/?/, "");
  const fn = Object.prototype.hasOwnProperty.call(ALL, action) ? ALL[action] : null;
  if (!fn) return json({ error: "Unknown action" }, 404);
  try {
    const user = await getUser(req);
    if (!user) return json({ error: "Please sign in again." }, 401);
    if ((action.startsWith("hr.") || action.startsWith("company.")) && user.access === "employee") return json({ error: "Not allowed" }, 403);
    if (action.startsWith("admin.") && user.access !== "admin") return json({ error: "Not allowed" }, 403);
    let body = {}; try { body = await req.json(); } catch {}
    return json(await fn(user, body || {}));
  } catch (e) {
    if (e.status) return json({ error: e.message }, e.status);
    console.error(action, "failed:", e.message);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
}

export default { fetch: handle };
