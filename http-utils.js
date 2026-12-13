import fs from "node:fs";

export function getCookies(req) {
  const result = {};
  for (const item of (req.headers.cookie ?? "").split(";")) {
    const index = item.indexOf("=");
    if (index >= 0) result[item.slice(0, index).trim()] = decodeURIComponent(item.slice(index + 1).trim());
  }
  return result;
}

export function setCookie(name, value, maxAge) {
  return `${name}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}

export function securityHeaders(res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'");
}

export function sendHtml(res, status, body, cookies = []) {
  const data = Buffer.from(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Content-Length", data.length);
  if (cookies.length) res.setHeader("Set-Cookie", cookies);
  securityHeaders(res);
  res.end(data);
}

export function sendJson(res, status, value) {
  const data = Buffer.from(JSON.stringify(value));
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Length", data.length);
  securityHeaders(res);
  res.end(data);
}

export function sendAsset(res, status, contentType, fileUrl) {
  const data = fs.readFileSync(fileUrl);
  res.statusCode = status;
  res.setHeader("Content-Type", contentType);
  res.setHeader("Content-Length", data.length);
  securityHeaders(res);
  res.end(data);
}

export function redirect(res, location, cookies = []) {
  res.statusCode = 303;
  res.setHeader("Location", location);
  res.setHeader("Content-Length", "0");
  if (cookies.length) res.setHeader("Set-Cookie", cookies);
  securityHeaders(res);
  res.end();
}
