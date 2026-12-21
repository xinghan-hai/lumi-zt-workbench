const COOKIE_NAME = 'zt_access';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function parseCookies(header) {
  const cookies = {};
  (header || '').split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const value = part.slice(idx + 1).trim();
      cookies[key] = decodeURIComponent(value);
    }
  });
  return cookies;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function loginPage(message, path) {
  const note = message
    ? `<div class="msg">${escapeHtml(message)}</div>`
    : '<div class="hint">请输入访问码，或使用带 <code>?code=...</code> 的完整分享链接。</div>';

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex,nofollow">
<title>打板工作台 · 访问验证</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{min-height:100vh;background:#0d1117;color:#c9d1d9;display:flex;align-items:center;justify-content:center;padding:20px;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}
  .card{width:100%;max-width:380px;background:#161b22;border:1px solid #21262d;border-radius:12px;padding:26px 24px;box-shadow:0 18px 50px rgba(0,0,0,.35)}
  .mark{width:38px;height:38px;border-radius:10px;background:linear-gradient(135deg,#d4a017,#ff7875);display:flex;align-items:center;justify-content:center;color:#0d1117;font-weight:800;font-size:18px;margin-bottom:14px}
  h1{font-size:18px;color:#f0f6fc;margin-bottom:6px}
  .sub{font-size:12px;color:#7d8590;line-height:1.7;margin-bottom:16px}
  .msg{font-size:12px;color:#ff7875;background:rgba(255,77,79,.08);border:1px solid rgba(255,77,79,.35);border-radius:6px;padding:8px 10px;margin-bottom:12px}
  .hint{font-size:11px;color:#6e7681;line-height:1.7;margin-bottom:12px}
  code{color:#d4a017;background:#0d1117;padding:1px 4px;border-radius:3px}
  label{display:block;font-size:11px;color:#8b949e;margin-bottom:6px}
  input{width:100%;background:#0d1117;border:1px solid #30363d;border-radius:6px;color:#e6edf3;font-size:15px;padding:10px 12px;outline:none;letter-spacing:1px}
  input:focus{border-color:#d4a017}
  button{width:100%;margin-top:12px;background:#d4a017;border:0;border-radius:6px;color:#0d1117;font-weight:700;font-size:13px;padding:10px 12px;cursor:pointer}
  button:hover{filter:brightness(1.06)}
  .foot{margin-top:14px;font-size:10.5px;color:#6e7681;line-height:1.7}
</style>
</head>
<body>
  <div class="card">
    <div class="mark">板</div>
    <h1>打板工作台 · 访问验证</h1>
    <div class="sub">该看板仅对持有访问码的成员开放。验证通过后，本机将保留 30 天访问凭证。</div>
    ${note}
    <form method="GET" action="${escapeHtml(path)}">
      <label for="code">访问码</label>
      <input id="code" name="code" type="password" autocomplete="current-password" autofocus required placeholder="请输入访问码">
      <button type="submit">进入看板</button>
    </form>
    <div class="foot">仅供复盘与交易计划参考，不构成投资建议。</div>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: 401,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
    },
  });
}

export async function onRequest(context) {
  const { request, next, env } = context;
  const accessCode = env.ACCESS_CODE;

  if (!accessCode) {
    return new Response('ACCESS_CODE is not configured.', {
      status: 503,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  const salt = env.COOKIE_SALT || 'lumi-zt-workbench';
  const expectedToken = await sha256Hex(`${accessCode}::${salt}`);
  const url = new URL(request.url);
  const path = url.pathname || '/';
  const cookies = parseCookies(request.headers.get('Cookie'));

  if (cookies[COOKIE_NAME] === expectedToken) {
    return next();
  }

  const provided = url.searchParams.get('code');
  if (provided) {
    if (provided === accessCode) {
      const cleanUrl = new URL(url.toString());
      cleanUrl.searchParams.delete('code');
      const target = cleanUrl.pathname + cleanUrl.search;

      return new Response(null, {
        status: 302,
        headers: {
          'Location': target || '/',
          'Set-Cookie': `${COOKIE_NAME}=${expectedToken}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE}`,
          'Cache-Control': 'no-store',
        },
      });
    }
    return loginPage('访问码不正确，请重新输入。', path);
  }

  return loginPage('', path);
}