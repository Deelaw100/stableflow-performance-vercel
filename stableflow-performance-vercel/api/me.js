import { getUser, getRoster, json } from "../lib/session.js";
async function handle(req) {
  try {
    const u = await getUser(req);
    if (!u) return json({ error: "Not signed in" }, 401);
    const roster = await getRoster();
    const hasTeam = roster.some((p) => p.active && p.email !== u.email && String(p.lead).trim().toLowerCase() === u.name.toLowerCase());
    return json({ name: u.name, email: u.email, role: u.role, dept: u.dept, tier: u.tier, lead: u.lead, access: u.access, hasTeam });
  } catch (e) {
    console.error("me failed:", e.message);
    return json({ error: "Server error" }, 500);
  }
}

export default { fetch: handle };
