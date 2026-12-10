export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const sent = []; // used by tests when MAIL_DRY_RUN=1

export function shell({ preheader, title, bodyHtml }) {
  return `<!doctype html><html><body style="margin:0;background:#f3f1ec;font-family:Arial,Helvetica,sans-serif;color:#14162b">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</span>
<table width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px"><tr><td align="center">
<table width="100%" style="max-width:520px;background:#ffffff;border-radius:18px;overflow:hidden" cellpadding="0" cellspacing="0">
<tr><td style="background:#14162b;padding:22px 32px"><span style="color:#ffffff;font-weight:700;font-size:15px;letter-spacing:.14em">STABLEFLOW</span><span style="color:#ff6b57;font-weight:700;font-size:15px"> .</span></td></tr>
<tr><td style="padding:32px"><h1 style="margin:0 0 14px;font-size:22px;line-height:1.25">${esc(title)}</h1>${bodyHtml}</td></tr>
<tr><td style="padding:18px 32px;background:#faf8f4;font-size:12px;color:#6b6e85">People &amp; Culture, StableFlow HQ</td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendMail({ to, subject, preheader, title, bodyHtml, text }) {
  if (process.env.MAIL_DRY_RUN === "1") { sent.push({ to, subject, preheader }); return; }
  const url = process.env.MAIL_WEBHOOK_URL, key = process.env.MAIL_WEBHOOK_KEY;
  if (!url || !key) throw new Error("MAIL_WEBHOOK_URL / MAIL_WEBHOOK_KEY are not set");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  let raw = "";
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "relayMail", key, to, subject,
        name: process.env.SENDER_NAME || "StableFlow People & Culture",
        text: text || `${title}\n\n${preheader}`,
        html: shell({ preheader, title, bodyHtml })
      }),
      redirect: "follow",
      signal: ctl.signal
    });
    raw = await r.text();
  } catch (e) {
    throw new Error("Mail relay unreachable: " + (e.name === "AbortError" ? "timed out" : e.message));
  } finally { clearTimeout(timer); }
  let j = null;
  try { j = JSON.parse(raw); } catch {}
  if (!j || j.ok !== true) throw new Error("Mail relay failed: " + ((j && j.error) || raw.slice(0, 120) || "no response"));
}

export function codeEmail(name, code) {
  const first = String(name).split(" ")[0];
  return {
    subject: "Your StableFlow sign-in code",
    preheader: "It works for 10 minutes. If you didn't ask for it, ignore this email.",
    title: `Hi ${first}, here's your code`,
    bodyHtml: `<p style="font-size:15px;line-height:1.6;margin:0 0 20px;color:#3a3d57">Enter this code to sign in. It works once and expires in 10 minutes.</p>
<div style="font-size:34px;font-weight:700;letter-spacing:.35em;background:#f3f1ec;border-radius:12px;padding:18px 0;text-align:center;color:#14162b">${esc(code)}</div>
<p style="font-size:13px;line-height:1.6;margin:20px 0 0;color:#6b6e85">Didn't request this? You can ignore it. Nobody can sign in without the code.</p>`,
    text: `Hi ${first},\n\nYour StableFlow sign-in code is ${code}. It works once and expires in 10 minutes.\n\nIf you didn't ask for it, ignore this email.\n\nPeople & Culture, StableFlow HQ`
  };
}
