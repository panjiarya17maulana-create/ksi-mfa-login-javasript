import { DEMO_USER, DEMO_PASSWORD } from "./auth.js";

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function page(title, body, mfa, script = "") {
  const badge = mfa
    ? '<span class="badge on">MODE: VERIFIKASI TAMBAHAN (MFA) AKTIF</span>'
    : '<span class="badge off">MODE RENTAN: MFA NONAKTIF (hanya untuk pengujian)</span>';
  const scriptTag = script ? `<script src="${script}" defer></script>` : "";
  return `<!doctype html><html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="/style.css">${scriptTag}</head><body><div class="card">${badge}${body}</div>
<footer>Prototipe pembelajaran KSI - data sintetis, bukan untuk produksi.</footer></body></html>`;
}

export function loginForm(error = "", username = "") {
  const err = error ? `<div class="err">${escapeHtml(error)}</div>` : "";
  return `<h1>Masuk Portal Akademik</h1><p class="sub">Langkah 1 dari 2: kata sandi</p>
<form method="post" action="/login" autocomplete="off">
<label for="u">Username</label><input type="text" id="u" name="username" value="${escapeHtml(username)}" maxlength="64">
<label for="p">Kata sandi</label><input type="password" id="p" name="password" maxlength="128">
<button type="submit">Lanjut</button></form>${err}
<p class="small">Akun latihan: <b>${DEMO_USER}</b> / <b>${escapeHtml(DEMO_PASSWORD)}</b></p>`;
}

export function verifyForm(error = "") {
  const err = error ? `<div class="err">${escapeHtml(error)}</div>` : "";
  return `<h1>Verifikasi Tambahan</h1><p class="sub">Langkah 2 dari 2: masukkan kode 6 digit dari aplikasi authenticator.</p>
<form method="post" action="/verify" autocomplete="off">
<label for="c">Kode verifikasi</label>
<input type="text" id="c" name="code" class="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code">
<button type="submit">Verifikasi</button></form>${err}
<form method="get" action="/login"><button class="sec" type="submit">Batal</button></form>
<p class="small">Buka <b>/authenticator</b> (khusus demo) untuk melihat kode.</p>`;
}

export function dashboard(user, mfa) {
  const note = mfa
    ? "Anda masuk dengan <b>dua faktor</b>: sandi + kode verifikasi."
    : "Anda masuk hanya dengan <b>sandi</b> (MFA nonaktif).";
  return `<h1>Selamat datang, ${escapeHtml(user)}</h1><p class="sub">Dashboard (simulasi)</p>
<div class="ok">Login berhasil. ${note}</div>
<form method="post" action="/logout"><button type="submit">Keluar</button></form>`;
}
