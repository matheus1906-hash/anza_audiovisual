// Testes de segurança do painel e das funções: autenticação, CSRF, sessões, limites, cabeçalhos e vazamento de dados.
import test from "node:test";
import assert from "node:assert/strict";
import { makeEnv, makeKey, ORIGIN, req, goodConfig } from "./helpers.mjs";
import { makeHash, makeSession, authenticate } from "../functions/_lib/auth.js";
import * as login from "../functions/admin/api/login.js";
import * as cfgApi from "../functions/admin/api/config.js";
import * as photos from "../functions/admin/api/photos.js";
import * as hero from "../functions/admin/api/hero.js";
import * as audit from "../functions/admin/api/audit.js";
import * as diag from "../functions/admin/api/diag.js";
import * as me from "../functions/admin/api/me.js";
import * as logout from "../functions/admin/api/logout.js";
import * as media from "../functions/media/[name].js";
import * as pub from "../functions/api/config.js";

const key = await makeKey("k1");
const users = { dona: { role: "owner", hash: await makeHash("frase-longa-da-dona-2026") }, dev: { role: "dev", hash: await makeHash("frase-longa-do-dev-2026") } };
const mk = (extra = {}) => makeEnv(key, { ADMIN_USERS: JSON.stringify(users), SESSION_SECRET: "s".repeat(40), TEAM_DOMAIN: "", POLICY_AUD: "", ...extra });
const withCookie = (c, init = {}) => new Request(ORIGIN + "/x", { ...init, headers: { ...(init.headers || {}), Cookie: `__Host-anza_session=${c}` } });
const doLogin = (env, usuario, senha, headers = {}) => login.onRequestPost({ request: req("/admin/api/login", { method: "POST", body: { usuario, senha }, csrf: true, headers }), env });

test("toda rota do painel recusa quem não fez login (401), em qualquer método", async () => {
  const env = mk();
  const chamadas = [
    ["config GET", () => cfgApi.onRequestGet({ request: req("/x"), env })],
    ["config PUT", () => cfgApi.onRequestPut({ request: req("/x", { method: "PUT", csrf: true, body: goodConfig() }), env })],
    ["photos POST", () => photos.onRequestPost({ request: req("/x", { method: "POST", csrf: true, body: {} }), env })],
    ["hero POST", () => hero.onRequestPost({ request: req("/x", { method: "POST", csrf: true, body: {} }), env })],
    ["audit GET", () => audit.onRequestGet({ request: req("/x"), env })],
    ["diag GET", () => diag.onRequestGet({ request: req("/x"), env })],
    ["me GET", () => me.onRequestGet({ request: req("/x"), env })],
  ];
  for (const [nome, f] of chamadas) { const r = await f(); assert.equal(r.status, 401, nome); }
});

test("CSRF: login, logout e alterações recusam origem de fora, cabeçalho ausente e tipo errado", async () => {
  const env = mk();
  const ok = await doLogin(env, "dona", "frase-longa-da-dona-2026"); assert.equal(ok.status, 200);
  const c = /__Host-anza_session=([^;]+)/.exec(ok.headers.get("Set-Cookie"))[1];
  const variantes = {
    "origem de outro site": { Origin: "https://evil.example", "X-Requested-With": "anza-admin", "Content-Type": "application/json" },
    "sem Origin": { "X-Requested-With": "anza-admin", "Content-Type": "application/json" },
    "sem X-Requested-With": { Origin: ORIGIN, "Content-Type": "application/json" },
    "form simples": { Origin: ORIGIN, "X-Requested-With": "anza-admin", "Content-Type": "application/x-www-form-urlencoded" },
    "Sec-Fetch-Site cross-site": { Origin: ORIGIN, "X-Requested-With": "anza-admin", "Content-Type": "application/json", "Sec-Fetch-Site": "cross-site" },
  };
  for (const [nome, h] of Object.entries(variantes)) {
    const put = await cfgApi.onRequestPut({ request: withCookie(c, { method: "PUT", headers: h, body: JSON.stringify(goodConfig()) }), env });
    assert.equal(put.status, 403, "PUT " + nome);
    const lg = await login.onRequestPost({ request: new Request(ORIGIN + "/x", { method: "POST", headers: h, body: JSON.stringify({ usuario: "dona", senha: "x" }) }), env });
    assert.equal(lg.status, 403, "login " + nome);
    const out = await logout.onRequestPost({ request: withCookie(c, { method: "POST", headers: h, body: "{}" }), env });
    assert.equal(out.status, 403, "logout " + nome);
  }
  for (const [nome, h] of Object.entries({ "origem de fora": { Origin: "https://evil.example", "X-Requested-With": "anza-admin" }, "sem cabeçalho próprio": { Origin: ORIGIN } })) {
    const fd = new FormData(); fd.set("meta", "{}");
    const r = await photos.onRequestPost({ request: withCookie(c, { method: "POST", headers: h, body: fd }), env });
    assert.equal(r.status, 403, "upload " + nome);
  }
});

test("cookie de sessão: prefixo __Host-, HttpOnly, Secure, SameSite=Strict, sem Domain", async () => {
  const r = await doLogin(mk(), "dona", "frase-longa-da-dona-2026");
  const c = r.headers.get("Set-Cookie");
  assert.match(c, /^__Host-anza_session=/);
  for (const a of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/"]) assert.ok(c.includes(a), a);
  assert.equal(/Domain=/i.test(c), false);
});

test("trocar a senha derruba as sessões antigas", async () => {
  const env = mk();
  const c = /__Host-anza_session=([^;]+)/.exec((await doLogin(env, "dona", "frase-longa-da-dona-2026")).headers.get("Set-Cookie"))[1];
  assert.equal((await authenticate(withCookie(c), env)).ok, true);
  const nova = { ...users, dona: { role: "owner", hash: await makeHash("outra-frase-completamente-nova-1") } };
  assert.equal((await authenticate(withCookie(c), { ...env, ADMIN_USERS: JSON.stringify(nova) })).ok, false);
});

test("cookie de dono não vira dev: o papel vem da lista, não do cookie", async () => {
  const env = mk(); const tok = await makeSession(env, "dona");
  const a = await authenticate(withCookie(tok), env);
  assert.equal(a.role, "owner");
  assert.equal((await diag.onRequestGet({ request: withCookie(tok), env })).status, 403);
});

test("tentativas em rajada não furam o limite (a tentativa é contada antes de conferir a senha)", async () => {
  const env = mk();
  const rs = await Promise.all(Array.from({ length: 8 }, (_, i) => doLogin(env, "dona", "errada" + i)));
  const codigos = rs.map((r) => r.status);
  assert.ok(codigos.filter((s) => s === 401).length <= 5, "no máximo 5 respostas 401: " + codigos);
  assert.equal((await doLogin(env, "dona", "frase-longa-da-dona-2026")).status, 429);
});

test("limite por usuário vale mesmo trocando de IP", async () => {
  const env = mk();
  for (let i = 0; i < 12; i++) await doLogin(env, "dona", "x" + i, { "CF-Connecting-IP": `10.0.0.${i + 1}` });
  assert.equal((await doLogin(env, "dona", "frase-longa-da-dona-2026", { "CF-Connecting-IP": "10.9.9.9" })).status, 429);
});

test("nomes de usuário perigosos não passam (__proto__, constructor, maiúsculas, caracteres estranhos)", async () => {
  const env = mk();
  for (const u of ["__proto__", "constructor", "toString", "../dona", "dona\u0000", "DONA ", "d'o"]) {
    const r = await doLogin(env, u, "frase-longa-da-dona-2026");
    assert.ok([401, 400, 429].includes(r.status) && r.headers.get("Set-Cookie") === null || (u.trim().toLowerCase() === "dona" && r.status === 200), u + " -> " + r.status);
  }
});

test("a resposta de login nunca devolve hash, segredo ou lista de usuários", async () => {
  const r = await doLogin(mk(), "dona", "frase-longa-da-dona-2026");
  const t = await r.text();
  for (const bad of ["pbkdf2", "SESSION", "hash", "frase-longa"]) assert.equal(t.includes(bad), false, bad);
});

test("API pública não vaza e-mails, hashes nem dados internos", async () => {
  const env = mk({ OWNER_EMAILS: "dona@exemplo.com", DEV_EMAILS: "dev@exemplo.com" });
  const r = await pub.onRequestGet({ request: new Request(ORIGIN + "/api/config"), env });
  const t = await r.text();
  for (const bad of ["dona@", "dev@", "pbkdf2", "updatedBy", "audit", "ADMIN_USERS", "SESSION_SECRET"]) assert.equal(t.includes(bad), false, bad);
  assert.equal(r.headers.get("Cache-Control").includes("private"), true);
  assert.equal(r.headers.get("X-Content-Type-Options"), "nosniff");
});

test("respostas da API: sem cache, nosniff e sem referrer", async () => {
  const env = mk(); const tok = await makeSession(env, "dona");
  const r = await cfgApi.onRequestGet({ request: withCookie(tok), env });
  assert.equal(r.headers.get("Cache-Control"), "no-store");
  assert.equal(r.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(r.headers.get("Referrer-Policy"), "no-referrer");
});

test("/media: nomes fora do padrão (traversal, extensões, chaves internas) dão 404; arquivos saem travados", async () => {
  const env = mk();
  await env.ANZA_KV.put("config", "{}"); await env.ANZA_KV.put("m:uabcdefghij:480", new Uint8Array([0xff, 0xd8, 0xff, 0xd9]));
  const get = (name) => media.onRequestGet({ request: new Request(ORIGIN + "/media/" + name), env, params: { name } });
  for (const n of ["../config", "..%2fconfig", "config", "m:uabcdefghij:480", "uabcdefghij-480.svg", "uabcdefghij-480.jpg.html", "UABCDEFGHIJ-480.jpg", "rl:ip:local", "hero-x.mp4"]) assert.equal((await get(n)).status, 404, n);
  const ok = await get("uabcdefghij-480.jpg");
  assert.equal(ok.status, 200); assert.equal(ok.headers.get("Content-Type"), "image/jpeg");
  assert.match(ok.headers.get("Content-Security-Policy"), /sandbox/);
  assert.equal(ok.headers.get("X-Content-Type-Options"), "nosniff");
});

test("enviar arquivo que não é JPEG (HTML, SVG, PNG) com extensão .jpg é recusado", async () => {
  const env = mk(); const tok = await makeSession(env, "dona");
  for (const bytes of ["<svg onload=alert(1)>", "<html><script>alert(1)</script>", "\x89PNG\r\n\x1a\n"]) {
    const fd = new FormData();
    fd.set("meta", JSON.stringify({ rev: 0, n: "festa", t: "x", a: "" }));
    for (const s of ["480", "800", "full"]) fd.set("f" + s, new File([bytes], "a.jpg", { type: "image/jpeg" }));
    const r = await photos.onRequestPost({
      request: new Request(ORIGIN + "/x", { method: "POST", body: fd, headers: { Cookie: `__Host-anza_session=${tok}`, Origin: ORIGIN, "X-Requested-With": "anza-admin", "Content-Length": "500" } }), env });
    assert.ok([400, 413].includes(r.status), bytes.slice(0, 8) + " -> " + r.status);
  }
});

test("com o KV fora do ar o login falha fechado (não entra) e o site público continua respondendo", async () => {
  const env = mk(); env.ANZA_KV.fail = true;
  const r = await doLogin(env, "dona", "senha-errada");
  assert.notEqual(r.status, 200);
  const p = await pub.onRequestGet({ request: new Request(ORIGIN + "/api/config"), env });
  assert.equal(p.status, 200);
});
