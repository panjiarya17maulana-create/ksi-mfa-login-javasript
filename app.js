import http from "node:http";
import { AuthService, DEMO_USER, DEMO_PASSWORD } from "./auth.js";
import {
  getCookies,
  setCookie,
  securityHeaders,
  sendHtml,
  sendJson,
  sendAsset,
  redirect,
} from "./http-utils.js";
import { page, loginForm, verifyForm, dashboard, escapeHtml } from "./views.js";

export function makeServer(svc, port = 8000) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    const path = url.pathname;
    const cookies = getCookies(req);
    const mfa = svc.mfaEnabled;

    if (req.method === "GET") {
      if (path === "/style.css") {
        return sendAsset(res, 200, "text/css; charset=utf-8", new URL("./public/style.css", import.meta.url));
      }
      if (path === "/authenticator.js") {
        return sendAsset(res, 200, "text/javascript; charset=utf-8", new URL("./public/authenticator.js", import.meta.url));
      }
      if (path === "/") {
        return redirect(res, svc.getSession(cookies.session) ? "/dashboard" : "/login");
      }
      if (path === "/login") return sendHtml(res, 200, page("Login", loginForm(), mfa));
      if (path === "/verify") {
        if (!mfa || !svc.pending.has(cookies.pending ?? "")) return redirect(res, "/login");
        return sendHtml(res, 200, page("Verifikasi", verifyForm(), mfa));
      }
      if (path === "/dashboard") {
        const user = svc.getSession(cookies.session);
        if (!user) return redirect(res, "/login");
        return sendHtml(res, 200, page("Dashboard", dashboard(user, mfa), mfa));
      }
      if (path === "/authenticator") {
        const ip = req.socket.remoteAddress;
        if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(ip)) {
          return sendHtml(res, 403, page("Ditolak", "<h1>Ditolak</h1>", mfa));
        }
        const view = svc.authenticatorView(DEMO_USER);
        let body = `<h1>Simulator Authenticator</h1><p class="sub">Khusus demo: pada sistem nyata kode ini muncul di
<b>ponsel</b> pengguna, bukan di server.</p>
<div class="code" id="totp-code" aria-live="polite">${view.code.slice(0, 3)} ${view.code.slice(3)}</div>
<p class="sub">Berganti dalam <b id="totp-remaining">${view.remaining}</b> detik.</p>
<p class="small" id="totp-status" aria-live="polite"></p>
<label>Rahasia Base32</label><div class="mono">${escapeHtml(view.secret)}</div>
<label>URI otpauth</label><div class="mono">${escapeHtml(view.uri)}</div>`;
        const doc = page("Authenticator", body, mfa, "/authenticator.js");
        return sendHtml(res, 200, doc);
      }
      if (path === "/authenticator.json") {
        const ip = req.socket.remoteAddress;
        if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(ip)) {
          return sendJson(res, 403, { error: "Ditolak" });
        }
        const view = svc.authenticatorView(DEMO_USER);
        return sendJson(res, 200, {
          code: view.code,
          remaining: view.remaining,
        });
      }
      return sendHtml(res, 404, page("404", "<h1>Tidak ditemukan</h1>", mfa));
    }

    if (req.method === "POST") {
      let raw = "";
      req.on("data", chunk => {
        raw += chunk;
        if (raw.length > 4096) req.destroy();
      });
      await new Promise(resolve => req.on("end", resolve));
      const form = Object.fromEntries(new URLSearchParams(raw));
      const ip = req.socket.remoteAddress ?? "-";

      if (path === "/login") {
        const result = svc.loginPassword(form.username, form.password, ip);
        if (result.code === "NEED_MFA") return redirect(res, "/verify", [setCookie("pending", result.token, svc.pendingTtl)]);
        if (result.code === "OK") return redirect(res, "/dashboard", [setCookie("session", result.token, svc.sessionTtl)]);
        const status = result.code === "LOCKED" ? 429 : 401;
        return sendHtml(res, status, page("Login", loginForm(result.message, form.username), mfa));
      }
      if (path === "/verify") {
        const result = svc.verifyOtp(cookies.pending, form.code, ip);
        if (result.code === "OK") {
          return redirect(res, "/dashboard", [
            setCookie("session", result.token, svc.sessionTtl),
            setCookie("pending", "", 0),
          ]);
        }
        if (result.code === "EXPIRED" || result.code === "LOCKED") {
          const status = result.code === "LOCKED" ? 429 : 401;
          return sendHtml(res, status, page("Login", loginForm(result.message), mfa), [setCookie("pending", "", 0)]);
        }
        return sendHtml(res, 401, page("Verifikasi", verifyForm(result.message), mfa));
      }
      if (path === "/logout") {
        svc.logout(cookies.session, ip);
        return redirect(res, "/login", [setCookie("session", "", 0)]);
      }
      return sendHtml(res, 404, page("404", "<h1>Tidak ditemukan</h1>", mfa));
    }

    res.statusCode = 405;
    securityHeaders(res);
    res.end();
  });
  return server.listen(port);
}

function main() {
  const args = process.argv.slice(2);
  const mfaEnabled = !args.includes("--no-mfa");
  const portIndex = args.indexOf("--port");
  const port = portIndex >= 0 ? Number(args[portIndex + 1]) : 8000;
  const svc = new AuthService("data", "logs/auth.log", { mfaEnabled });
  svc.ensureDemoUser();
  const server = makeServer(svc, port);
  server.on("listening", () => {
    const address = server.address();
    console.log("=".repeat(60));
    console.log(` Server berjalan: http://127.0.0.1:${address.port} (Ctrl+C untuk berhenti)`);
    console.log(` Mode MFA       : ${mfaEnabled ? "AKTIF" : "NONAKTIF (rentan)"}`);
    console.log(` Akun latihan   : ${DEMO_USER} / ${DEMO_PASSWORD}`);
    console.log(` Simulator kode : http://127.0.0.1:${address.port}/authenticator`);
    console.log(" Log audit      : logs/auth.log");
    console.log("=".repeat(60));
  });
}

if (process.argv[1]?.endsWith("app.js")) main();
