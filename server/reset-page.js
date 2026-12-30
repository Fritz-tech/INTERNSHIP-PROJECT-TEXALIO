import crypto from "node:crypto";

/**
 * The page behind the link in password reset emails. It posts the new password
 * to Better Auth's own /api/auth/reset-password endpoint.
 */
const STYLE = `
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#F3F3F6;color:#111116;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{width:100%;max-width:420px}
.brand{font-weight:700;font-size:18px;margin:0 0 28px}
h1{font-size:32px;line-height:1.12;letter-spacing:-.02em;margin:0 0 10px}
p{font-size:15px;line-height:1.5;color:#6B6B76;margin:0 0 24px}
label{display:block;font-size:13px;font-weight:600;margin:0 0 6px}
input{width:100%;height:54px;border:1.5px solid #E7E7EC;border-radius:18px;padding:0 18px;font:inherit;font-size:16px;background:#fff;color:inherit;margin:0 0 16px}
input:focus{outline:0;border-color:#5B4EF5}
button{width:100%;height:54px;border:0;border-radius:27px;background:#5B4EF5;color:#fff;font:inherit;font-weight:600;font-size:16px;cursor:pointer}
button:disabled{opacity:.6}
.show{display:flex;align-items:center;gap:8px;font-weight:500;margin:0 0 20px}
.show input{width:18px;height:18px;margin:0}
#error{color:#C9303A;margin:0 0 16px}
[hidden]{display:none!important}
@media(prefers-color-scheme:dark){body{background:#0C0C10;color:#F4F4F8}p{color:#9C9CA8}input{background:#18181F;border-color:#26262F}#error{color:#FF6B73}}
`;

const SCRIPT = `
const token = new URLSearchParams(location.search).get('token');
history.replaceState(null, '', location.pathname);
const $ = (id) => document.getElementById(id);
const showOnly = (id) => ['form', 'done', 'invalid'].forEach((x) => { $(x).hidden = x !== id; });
const fail = (text) => { $('error').textContent = text; $('error').hidden = false; };
showOnly(token ? 'form' : 'invalid');
$('show').addEventListener('change', (e) => {
  $('password').type = $('confirm').type = e.target.checked ? 'text' : 'password';
});
$('reset').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('error').hidden = true;
  const newPassword = $('password').value;
  if (newPassword.length < 8) return fail('Use at least 8 characters.');
  if (newPassword !== $('confirm').value) return fail('The two passwords do not match.');
  $('submit').disabled = true;
  try {
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword, token }),
    });
    if (res.ok) return showOnly('done');
    const body = await res.json().catch(() => null);
    if (body && body.code === 'INVALID_TOKEN') return showOnly('invalid');
    fail((body && body.message) || 'Could not change your password. Please try again.');
  } catch {
    fail('Could not connect. Check your internet and try again.');
  } finally {
    $('submit').disabled = false;
  }
});
`;

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>Reset your Textlio password</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<div class="brand">Textlio</div>
<section id="form" hidden>
<h1>Choose a new password</h1>
<p>You will use it with the same email address.</p>
<form id="reset">
<label for="password">New password</label>
<input id="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required>
<label for="confirm">Type it again</label>
<input id="confirm" type="password" autocomplete="new-password" maxlength="128" required>
<label class="show"><input id="show" type="checkbox"> Show password</label>
<p id="error" role="alert" hidden></p>
<button id="submit">Save new password</button>
</form>
</section>
<section id="done" hidden>
<h1>Password changed</h1>
<p>Open Textlio and log in with your email and new password. Every other device has been signed out.</p>
</section>
<section id="invalid" hidden>
<h1>This link has expired</h1>
<p>Reset links work once and last for 1 hour. Open Textlio, tap Forgot password and we will email you a new one.</p>
</section>
<noscript><p>Turn on JavaScript to reset your password.</p></noscript>
</main>
<script>${SCRIPT}</script>
</body>
</html>`;

const hash = (text) => `'sha256-${crypto.createHash("sha256").update(text).digest("base64")}'`;
const CSP = [
  "default-src 'none'",
  `style-src ${hash(STYLE)}`,
  `script-src ${hash(SCRIPT)}`,
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

export function registerPasswordResetPage(app) {
  app.get("/reset-password", (_req, res) => {
    res.set({
      "Content-Security-Policy": CSP,
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.type("html").send(PAGE);
  });
}
