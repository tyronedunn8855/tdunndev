/* Form endpoint (Vercel Function). Checks every field on the server, verifies Cloudflare Turnstile when it is set up,
   then sends through EmailJS with the private key, so no key has to live in the page.
   Environment variables (Vercel > Project > Settings > Environment Variables):
     EMAILJS_PRIVATE_KEY  required to turn this on; without it the page falls back to sending from the browser
     TURNSTILE_SECRET     optional; when set, every send must carry a valid Turnstile token
     ALLOWED_ORIGINS      optional, comma separated; default https://tdunndev.vercel.app */
const EMAILJS = { service_id: 'service_z0m1yz6', template_id: 'template_3fyg1qk', user_id: '02UG_pURKrhzKlAfP' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const json = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const str = (v, max) => (typeof v === 'string' ? v.trim() : '').slice(0, max + 1);

export function check(d) {
  const f = {
    kind: d.kind === 'request' ? 'request' : 'contact',
    from_name: str(d.from_name, 120), from_email: str(d.from_email, 200),
    subject: str(d.subject, 200), message: str(d.message, 6000)
  };
  const errors = {};
  if (!f.from_name) errors.from_name = 'Please add your name.';
  else if (f.from_name.length > 120) errors.from_name = 'That name is too long.';
  if (!EMAIL_RE.test(f.from_email) || f.from_email.length > 200) errors.from_email = 'That email does not look complete.';
  if (!f.message) errors.message = 'Please write a short message.';
  else if (f.message.length > 6000) errors.message = 'That message is too long.';
  if (f.subject.length > 200) errors.subject = 'That subject is too long.';
  if (!f.subject) f.subject = f.kind === 'request' ? 'Website request' : 'General question';
  return { f, errors };
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return json(405, { ok: false, error: 'Use POST.' });
    const env = process.env;
    if (!env.EMAILJS_PRIVATE_KEY) return json(503, { ok: false, fallback: true });
    const allowed = (env.ALLOWED_ORIGINS || 'https://tdunndev.vercel.app').split(',').map(s => s.trim());
    const origin = request.headers.get('origin') || '';
    // Vercel preview builds of this project (tdunndev-<hash>-<team>.vercel.app) count as the site too.
    const preview = /^https:\/\/tdunndev-[a-z0-9-]+\.vercel\.app$/.test(origin);
    if (!allowed.includes(origin) && !preview) return json(403, { ok: false, error: 'This form only works on the site.' });
    const raw = await request.text();
    if (raw.length > 20000) return json(413, { ok: false, error: 'That message is too long.' });
    let d;
    try { d = JSON.parse(raw); } catch { return json(400, { ok: false, error: 'Bad request.' }); }
    if (!d || typeof d !== 'object') return json(400, { ok: false, error: 'Bad request.' });
    // bots: the hidden field is filled, or the form was sent faster than a person can type. Answer OK, send nothing.
    if (d.website || !(Number(d.elapsed) >= 2500)) return json(200, { ok: true });
    const { f, errors } = check(d);
    if (Object.keys(errors).length) return json(400, { ok: false, errors });
    if (env.TURNSTILE_SECRET) {
      const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
      const v = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: str(d.token, 2048), remoteip: ip || undefined })
      }).then(r => r.json()).catch(() => ({ success: false }));
      if (!v.success) return json(403, { ok: false, error: 'Please complete the check and send again.' });
    }
    // Pasted keys often carry spaces, a newline or quotes; strip them.
    const rawKey = env.EMAILJS_PRIVATE_KEY, key = rawKey.trim().replace(/^['"]|['"]$/g, '');
    const r = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...EMAILJS, accessToken: key,
        template_params: { from_name: f.from_name, from_email: f.from_email, subject: f.subject, message: f.message } })
    }).catch(() => null);
    if (!r || !r.ok) {
      // EmailJS's own reason (never contains the key), so a failed send can be diagnosed from the response or Vercel logs.
      let why = r ? `emailjs ${r.status}: ${(await r.text().catch(() => '')).slice(0, 160)}` : 'emailjs unreachable';
      // Hints about the saved key without revealing it.
      if (r && r.status === 403) why += ` [key: ${key === EMAILJS.user_id ? 'is the PUBLIC key' : 'not the public key'}${key !== rawKey ? ', had spaces/quotes' : ''}]`;
      console.error('[send]', why);
      return json(502, { ok: false, error: 'That did not send.', why });
    }
    return json(200, { ok: true });
  }
};
