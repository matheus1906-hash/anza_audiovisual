import test from "node:test";
import assert from "node:assert/strict";
import { makeEnv, makeKey, ORIGIN, req, sign } from "./helpers.mjs";
import { makeHash, makeSession, verifySession, authenticate, tokenFrom } from "../functions/_lib/auth.js";
import * as login from "../functions/admin/api/login.js";
import * as logout from "../functions/admin/api/logout.js";
import * as cfgApi from "../functions/admin/api/config.js";
import * as diagApi from "../functions/admin/api/diag.js";
import * as mw from "../functions/_middleware.js";
import * as pub from "../functions/api/config.js";

const key = await makeKey("k1");
const SECRET = "x".repeat(40);
const users = { anzawedding: { role: "owner", hash: await makeHash("senha-da-dona-123") }, matheus: { role: "dev", hash: await makeHash("senha-do-dev-456") } };
const mk = () => makeEnv(key, { ADMIN_USERS: JSON.stringify(users), SESSION_SECRET: SECRET, TEAM_DOMAIN: "", POLICY_AUD: "" });
const post = (env, body, headers = {}) => login.onRequestPost({ request: req("/admin/api/login", { method: "POST", body, csrf: true, headers }), env });
const cookieOf = (r) => /__Host-anza_session=([^;]+)/.exec(r.headers.get("Set-Cookie") || "")?.[1];

test("login correto devolve cookie HttpOnly/Secure/SameSite=Strict e papel", async () => {
  const env = mk(); const r = await post(env, { usuario: "AnzaWedding", senha: "senha-da-dona-123" });
  assert.equal(r.status, 200); const j = await r.json(); assert.deepEqual([j.user, j.role], ["anzawedding", "owner"]);
  const c = r.headers.get("Set-Cookie"); for (const a of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/", "Max-Age=43200"]) assert.ok(c.includes(a), a);
  assert.ok(!c.includes("senha"));
});
test("senha errada, usuário inexistente e campos vazios: 401/400 com a mesma mensagem", async () => {
  const env = mk();
  const a = await post(env, { usuario: "anzawedding", senha: "errada" }), b = await post(env, { usuario: "ninguem", senha: "errada" });
  assert.equal(a.status, 401); assert.equal(b.status, 401);
  assert.equal((await a.json()).error, (await b.json()).error);
  assert.equal((await post(env, { usuario: "", senha: "" })).status, 400);
  assert.equal((await post(env, { usuario: "a", senha: "x".repeat(300) })).status, 400);
  assert.equal(a.headers.get("Set-Cookie"), null);
});
test("bloqueia depois de várias tentativas erradas, mesmo com a senha certa; sucesso zera o contador", async () => {
  const env = mk();
  for (let i = 0; i < 5; i++) assert.equal((await post(env, { usuario: "anzawedding", senha: "x" + i })).status, 401);
  const r = await post(env, { usuario: "anzawedding", senha: "senha-da-dona-123" });
  assert.equal(r.status, 429); assert.equal(r.headers.get("Retry-After"), "900");
  const env2 = mk();
  for (let i = 0; i < 4; i++) await post(env2, { usuario: "anzawedding", senha: "x" });
  assert.equal((await post(env2, { usuario: "anzawedding", senha: "senha-da-dona-123" })).status, 200);
  for (let i = 0; i < 4; i++) assert.equal((await post(env2, { usuario: "anzawedding", senha: "x" })).status, 401, "contador voltou a zero");
});
test("sem CSRF, sem configuração ou método errado: recusado", async () => {
  const env = mk();
  assert.equal((await login.onRequestPost({ request: req("/x", { method: "POST", body: { usuario: "a", senha: "b" } }), env })).status, 403);
  const semConf = makeEnv(key);
  assert.equal((await post(semConf, { usuario: "anzawedding", senha: "senha-da-dona-123" })).status, 503);
  assert.equal((await login.onRequest({ request: req("/x"), env })).status, 405);
  const curto = makeEnv(key, { ADMIN_USERS: JSON.stringify(users), SESSION_SECRET: "curto" });
  assert.equal((await post(curto, { usuario: "anzawedding", senha: "senha-da-dona-123" })).status, 503, "segredo curto não vale");
});
test("sessão: abre a API do painel com o papel certo; dono não vê diagnóstico, dev vê", async () => {
  const env = mk();
  const c1 = cookieOf(await post(env, { usuario: "anzawedding", senha: "senha-da-dona-123" })), c2 = cookieOf(await post(env, { usuario: "matheus", senha: "senha-do-dev-456" }));
  const get = (api, c) => api.onRequestGet({ request: new Request(ORIGIN + "/x", { headers: { Cookie: `__Host-anza_session=${c}` } }), env });
  const r = await get(cfgApi, c1); assert.equal(r.status, 200); assert.equal((await r.json()).me.role, "owner");
  assert.equal((await get(diagApi, c1)).status, 403);
  const d = await get(diagApi, c2); assert.equal(d.status, 200); assert.equal((await d.json()).senhaConfigurada, 2);
});
test("sessão adulterada, expirada, de outro segredo ou de usuário removido é recusada", async () => {
  const env = mk(); const tok = await makeSession(env, "anzawedding");
  const [v, body, sig] = tok.split(".");
  const evil = Buffer.from(JSON.stringify({ u: "matheus", exp: 9999999999 })).toString("base64url");
  for (const t of [`${v}.${evil}.${sig}`, `${v}.${body}.AAAA`, "s1.x.y", "s1.", "lixo", tok + "x"]) assert.equal((await verifySession(t, env)).ok, false, t);
  assert.equal((await verifySession(await makeSession(env, "anzawedding", 1000), env)).reason, "expirado");
  assert.equal((await verifySession(tok, { ...env, SESSION_SECRET: "y".repeat(40) })).ok, false);
  const sem = { ...env, ADMIN_USERS: JSON.stringify({ matheus: users.matheus }) };
  const a = await authenticate(new Request(ORIGIN + "/x", { headers: { Cookie: `__Host-anza_session=${tok}` } }), sem);
  assert.equal(a.ok, false); assert.equal(a.status, 401);
});
test("logout apaga o cookie; GET sem login continua 401", async () => {
  const env = mk();
  const r = await logout.onRequestPost({ request: req("/x", { method: "POST", body: {}, csrf: true }), env });
  assert.match(r.headers.get("Set-Cookie"), /__Host-anza_session=;.*Max-Age=0/);
  assert.equal((await logout.onRequestPost({ request: req("/x", { method: "POST", body: {} }), env })).status, 403);
  assert.equal((await cfgApi.onRequestGet({ request: req("/x"), env })).status, 401);
});
test("manutenção e atalho 'admin' reconhecem a sessão por senha", async () => {
  const env = mk(); const c = cookieOf(await post(env, { usuario: "anzawedding", senha: "senha-da-dona-123" }));
  const put = await cfgApi.onRequestPut({ request: req("/admin/api/config", { method: "PUT", token: undefined, csrf: true, headers: { Cookie: `__Host-anza_session=${c}` }, body: { rev: 0, maintenance: { on: true, title: "Voltamos já", message: "ok" }, banner: { on: false, text: "" }, contacts: { wa: "5564981025380", instagram: "anza.wedding", youtube: "@anzaaudiovisual" }, photos: { hidden: [], added: [] }, videos: { items: [], hero: null }, texts: {} } }), env });
  assert.equal(put.status, 200);
  const run = (cookie) => mw.onRequest({ request: new Request(ORIGIN + "/", { headers: cookie ? { Cookie: `__Host-anza_session=${cookie}` } : {} }), env, next: async () => new Response("SITE") });
  assert.equal((await run()).status, 503); assert.equal(await (await run(c)).text(), "SITE");
  const j = await (await pub.onRequestGet({ request: new Request(ORIGIN + "/api/config", { headers: { Cookie: `__Host-anza_session=${c}` } }), env })).json();
  assert.equal(j.admin, true);
  assert.equal((await (await pub.onRequestGet({ request: new Request(ORIGIN + "/api/config"), env })).json()).admin, false);
});
test("o Access continua funcionando junto (sem ADMIN_USERS)", async () => {
  const env = makeEnv(key); const t = await sign(key, { email: "dona@exemplo.com" });
  assert.equal((await cfgApi.onRequestGet({ request: req("/x", { token: t }), env })).status, 200);
});
