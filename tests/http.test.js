import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { AuthService } from "../auth.js";
import { makeServer } from "../app.js";
import { totpAt } from "../totp.js";

async function request(server, method, pathname, body = "", cookie) {
  const address = server.address();
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: "127.0.0.1",
      port: address.port,
      method,
      path: pathname,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        ...(cookie ? { Cookie: cookie } : {}),
      },
    }, res => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", chunk => { data += chunk; });
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    req.on("error", reject);
    req.end(body);
  });
}

test("full MFA HTTP flow", async (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "ksi-mfa-"));
  const svc = new AuthService(path.join(temp, "data"), path.join(temp, "auth.log"), {
    mfaEnabled: true,
    iterations: 1000,
  });
  const secret = svc.createUser("mahasiswa", "Latihan#2026");
  const server = makeServer(svc, 0);
  await new Promise(resolve => server.on("listening", resolve));
  t.after(() => server.close());

  let res = await request(server, "GET", "/dashboard");
  assert.equal(res.status, 303);
  assert.equal(res.headers.location, "/login");

  res = await request(server, "POST", "/login", "username=mahasiswa&password=Latihan%232026");
  assert.equal(res.headers.location, "/verify");
  const pending = res.headers["set-cookie"][0].split(";")[0];

  res = await request(server, "GET", "/dashboard", "", pending);
  assert.equal(res.headers.location, "/login");

  res = await request(server, "POST", "/verify", "code=000000", pending);
  assert.equal(res.status, 401);

  const code = totpAt(secret);
  res = await request(server, "POST", "/verify", `code=${code}`, pending);
  assert.equal(res.headers.location, "/dashboard");
  const session = res.headers["set-cookie"].find(v => v.startsWith("session=")).split(";")[0];

  res = await request(server, "GET", "/dashboard", "", session);
  assert.equal(res.status, 200);
  assert.match(res.body, /Login berhasil/);
});

test("authenticator updates in place every second", async (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "ksi-mfa-live-"));
  const svc = new AuthService(path.join(temp, "data"), path.join(temp, "auth.log"), {
    mfaEnabled: true,
    iterations: 1000,
  });
  svc.ensureDemoUser();
  const server = makeServer(svc, 0);
  await new Promise(resolve => server.on("listening", resolve));
  t.after(() => server.close());

  let res = await request(server, "GET", "/authenticator");
  assert.equal(res.status, 200);
  assert.doesNotMatch(res.body, /http-equiv="refresh"/);
  assert.match(res.body, /src="\/authenticator\.js"/);
  assert.match(res.body, /href="\/style\.css"/);
  assert.doesNotMatch(res.body, /halaman menyegarkan otomatis/);

  res = await request(server, "GET", "/authenticator.js");
  assert.equal(res.status, 200);
  assert.match(res.body, /setInterval\(tickCountdown, 1000\)/);
  assert.match(res.body, /setInterval\(syncAuthenticator, 1000\)/);

  res = await request(server, "GET", "/style.css");
  assert.equal(res.status, 200);
  assert.match(res.body, /\.code\{/);

  res = await request(server, "GET", "/authenticator.json");
  assert.equal(res.status, 200);
  assert.equal(res.headers["content-type"], "application/json; charset=utf-8");
  const view = JSON.parse(res.body);
  assert.match(view.code, /^\d{6}$/);
  assert.ok(view.remaining >= 1 && view.remaining <= 30);
});
