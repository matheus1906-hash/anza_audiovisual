import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { goodConfig, makeEnv, makeKey, ORIGIN, req, sign } from "./helpers.mjs";
import { validate, loadConfig, publicView, diff, LIMITS } from "../functions/_lib/config.js";
import { jpegSize, isMp4 } from "../functions/_lib/media.js";
import { TEXTS, NICHES } from "../functions/_lib/texts.js";
import * as cfgApi from "../functions/admin/api/config.js";
import * as photosApi from "../functions/admin/api/photos.js";
import * as heroApi from "../functions/admin/api/hero.js";
import * as mediaApi from "../functions/media/[name].js";
import * as pub from "../functions/api/config.js";

const key = await makeKey("k1");
const dona = await sign(key, { email: "dona@exemplo.com" });
const intruso = await sign(key, { email: "intruso@exemplo.com" });

// JPEG mínimo, mas com marcador SOF correto (o servidor lê as medidas dele)
function jpeg(w, h, pad = 100) {
  const head = [0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0];
  const sof = [0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
  return new Uint8Array([...head, ...sof, ...new Array(pad).fill(7), 0xff, 0xd9]);
}
const mp4 = (n = 64) => { const u = new Uint8Array(n); u.set([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70], 0); return u; };

async function postPhoto(env, token, { meta, files, headers = {}, csrf = true } = {}) {
  const f = new FormData();
  f.set("meta", JSON.stringify(meta));
  const set = files || { 480: jpeg(480, 640), 800: jpeg(800, 1066), full: jpeg(1200, 1600) };
  for (const [k, v] of Object.entries(set)) f.set("f" + k, new Blob([v], { type: "image/jpeg" }), k + ".jpg");
  const r0 = new Response(f), body = await r0.arrayBuffer();
  const h = { "Content-Type": r0.headers.get("content-type"), "Content-Length": String(body.byteLength), ...headers };
  if (csrf) { h.Origin = ORIGIN; h["X-Requested-With"] = "anza-admin"; }
  if (token) h["Cf-Access-Jwt-Assertion"] = token;
  return photosApi.onRequestPost({ request: new Request(ORIGIN + "/admin/api/photos", { method: "POST", headers: h, body }), env });
}
async function postHero(env, token, bytes, { rev, headers = {}, csrf = true, len } = {}) {
  const h = { "Content-Type": "video/mp4", "Content-Length": String(len ?? bytes.length), ...headers };
  if (csrf) { h.Origin = ORIGIN; h["X-Requested-With"] = "anza-admin"; }
  if (token) h["Cf-Access-Jwt-Assertion"] = token;
  const rv = rev ?? (await loadConfig(env)).rev;
  return heroApi.onRequestPost({ request: new Request(`${ORIGIN}/admin/api/hero?rev=${rv}`, { method: "POST", headers: h, body: bytes }), env });
}
const put = (env, body) => cfgApi.onRequestPut({ request: req("/admin/api/config", { method: "PUT", token: dona, body, csrf: true }), env });
const getMedia = (env, name, headers = {}) => mediaApi.onRequestGet({ request: new Request(`${ORIGIN}/media/${name}`, { headers }), env, params: { name } });
const META = (rev, over = {}) => ({ rev, n: "festa", t: "Brinde dos noivos", a: "Taças erguidas", ...over });
const cfgOf = async (env) => loadConfig(env);

test("jpegSize lê medidas e recusa lixo; isMp4 confere 'ftyp'", () => {
  assert.deepEqual(jpegSize(jpeg(321, 123)), { w: 321, h: 123 });
  assert.equal(jpegSize(new Uint8Array([1, 2, 3, 4, 5])), null);
  assert.equal(jpegSize(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10])), null, "PNG não passa");
  assert.equal(isMp4(mp4()), true); assert.equal(isMp4(new Uint8Array(64)), false);
});

test("textos: só chaves conhecidas; igual ao padrão ou vazio volta ao original; sem links nem HTML", () => {
  const def = TEXTS.find((t) => t.k === "hero_title");
  assert.equal(TEXTS.length, new Set(TEXTS.map((t) => t.k)).size, "chaves únicas");
  let v = validate(goodConfig({ texts: { hero_title: "  Filmes   que  emocionam <b>x</b> " } }));
  assert.equal(v.ok, true); assert.equal(v.value.texts.hero_title, "Filmes que emocionam b x /b");
  v = validate(goodConfig({ texts: { hero_title: def.def, hero_lead: "" } }));
  assert.deepEqual(v.value.texts, {});
  for (const bad of [{ hacker: "x" }, { __proto__: { a: 1 }, constructor: "x" }, { hero_title: 5 }, { hero_title: "x".repeat(def.max + 1) }, { hero_title: "veja bit.ly/abc" }, { hero_title: "https://evil.com" }, { hero_title: "meusite.com" }]) {
    assert.equal(validate(goodConfig({ texts: bad })).ok, false, JSON.stringify(bad));
  }
  assert.equal(validate(goodConfig({ texts: "x" })).ok, false);
  assert.equal(validate(goodConfig({ texts: ["a"] })).ok, false);
});

test("vídeos do YouTube: só o código de 11 caracteres, sem repetir, no máximo 12", () => {
  const ok = validate(goodConfig({ videos: { items: [{ id: "dQw4w9WgXcQ", t: "Casamento Ana e Pedro" }], hero: null } }));
  assert.equal(ok.ok, true); assert.deepEqual(ok.value.videos.items, [{ id: "dQw4w9WgXcQ", t: "Casamento Ana e Pedro" }]);
  for (const id of ["short", "dQw4w9WgXc!", "https://youtu.be/abc", "dQw4w9WgXcQ1", "<script>aaaa", "../../etc/pa"]) assert.equal(validate(goodConfig({ videos: { items: [{ id, t: "" }], hero: null } })).ok, false, id);
  assert.equal(validate(goodConfig({ videos: { items: [{ id: "dQw4w9WgXcQ", t: "" }, { id: "dQw4w9WgXcQ", t: "" }], hero: null } })).ok, false, "repetido");
  const many = Array.from({ length: LIMITS.videos + 1 }, (_, i) => ({ id: String(i).padStart(11, "a"), t: "" }));
  assert.equal(validate(goodConfig({ videos: { items: many, hero: null } })).ok, false);
  assert.equal(validate(goodConfig({ videos: { items: [{ id: "dQw4w9WgXcQ", t: "veja site.com" }], hero: null } })).ok, false, "link no título");
});

test("configuração antiga (sem textos, fotos enviadas e vídeos) continua válida", async () => {
  const env = makeEnv(key);
  await env.ANZA_KV.put("config", JSON.stringify({ rev: 4, maintenance: { on: false, title: "Voltamos já", message: "" }, banner: { on: false, text: "" }, contacts: { wa: "5564981025380", instagram: "anza.wedding", youtube: "@anzaaudiovisual" }, photos: { hidden: ["festa-1"] } }));
  const c = await loadConfig(env);
  assert.equal(c.rev, 4); assert.deepEqual(c.photos.hidden, ["festa-1"]); assert.deepEqual(c.photos.added, []); assert.deepEqual(c.videos, { items: [], hero: null }); assert.deepEqual(c.texts, {});
});

test("envio de foto: grava os 3 tamanhos, entra no portfólio e é servida com cache longo", async () => {
  const env = makeEnv(key);
  const r = await postPhoto(env, dona, { meta: META(0) });
  assert.equal(r.status, 200); const j = await r.json();
  const it = j.config.photos.added[0];
  assert.match(it.id, /^u[a-z0-9]{10}$/); assert.equal(it.n, "festa"); assert.equal(it.w, 1200); assert.equal(it.h, 1600); assert.equal(j.config.rev, 1);
  for (const s of ["480", "800", "full"]) {
    const m = await getMedia(env, `${it.id}-${s}.jpg`);
    assert.equal(m.status, 200); assert.equal(m.headers.get("Content-Type"), "image/jpeg");
    assert.match(m.headers.get("Cache-Control"), /immutable/); assert.equal(m.headers.get("X-Content-Type-Options"), "nosniff");
    assert.deepEqual(jpegSize(new Uint8Array(await m.arrayBuffer())), s === "480" ? { w: 480, h: 640 } : s === "800" ? { w: 800, h: 1066 } : { w: 1200, h: 1600 });
  }
  const audit = await env.ANZA_KV.get("audit", "json"); assert.match(audit[0].changes[0], /Foto adicionada: Brinde dos noivos/);
  const p = await (await pub.onRequestGet({ request: req("/api/config"), env })).json();
  assert.equal(p.photos.added[0].id, it.id); assert.ok(!JSON.stringify(p).includes("exemplo.com"));
});

test("envio de foto: sem login, intruso, sem CSRF e método errado são recusados", async () => {
  const env = makeEnv(key);
  assert.equal((await postPhoto(env, undefined, { meta: META(0) })).status, 401);
  assert.equal((await postPhoto(env, intruso, { meta: META(0) })).status, 403);
  assert.equal((await postPhoto(env, dona, { meta: META(0), csrf: false })).status, 403);
  assert.equal((await postPhoto(env, dona, { meta: META(0), headers: { "Sec-Fetch-Site": "cross-site" } })).status, 403);
  assert.equal((await photosApi.onRequest({ request: req("/x"), env })).status, 405);
  assert.equal((await loadConfig(env)).photos.added.length, 0);
});

test("envio de foto: recusa arquivo que não é JPEG, medidas incoerentes, nicho/título inválidos e versão velha", async () => {
  const env = makeEnv(key);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 13]);
  assert.equal((await postPhoto(env, dona, { meta: META(0), files: { 480: png, 800: jpeg(800, 1066), full: jpeg(1200, 1600) } })).status, 400);
  assert.equal((await postPhoto(env, dona, { meta: META(0), files: { 480: jpeg(480, 640), 800: jpeg(800, 400), full: jpeg(1200, 1600) } })).status, 400, "proporção diferente");
  assert.equal((await postPhoto(env, dona, { meta: META(0), files: { 480: jpeg(48, 64), 800: jpeg(80, 106), full: jpeg(120, 160) } })).status, 400, "pequena demais");
  assert.equal((await postPhoto(env, dona, { meta: META(0), files: { 480: jpeg(480, 640), 800: jpeg(800, 1066) } })).status, 400, "falta o full");
  assert.equal((await postPhoto(env, dona, { meta: META(0, { n: "hacker" }) })).status, 400);
  assert.equal((await postPhoto(env, dona, { meta: META(0, { t: "" }) })).status, 400);
  assert.equal((await postPhoto(env, dona, { meta: META(0, { t: "visite evil.com" }) })).status, 400);
  assert.equal((await postPhoto(env, dona, { meta: META(0, { t: "x".repeat(61) }) })).status, 400);
  assert.equal((await postPhoto(env, dona, { meta: META(9) })).status, 409);
  assert.equal((await postPhoto(env, dona, { meta: "lixo" })).status, 400);
  assert.equal((await postPhoto(env, dona, { meta: META(0), files: { 480: jpeg(480, 640, 400 * 1024), 800: jpeg(800, 1066), full: jpeg(1200, 1600) } })).status, 413, "480 pesado demais");
  assert.equal((await loadConfig(env)).photos.added.length, 0);
  assert.equal([...env.ANZA_KV.m.keys()].filter((k) => k.startsWith("m:")).length, 0, "nada ficou guardado");
});

test("envio de foto: limite de fotos enviadas", async () => {
  const env = makeEnv(key);
  const added = Array.from({ length: LIMITS.photos }, (_, i) => ({ id: "u" + String(i).padStart(10, "a"), n: "festa", t: "F" + i, a: "F" + i, w: 800, h: 600 }));
  await env.ANZA_KV.put("config", JSON.stringify(goodConfig({ rev: 3, photos: { hidden: [], added } })));
  assert.equal((await postPhoto(env, dona, { meta: META(3) })).status, 400);
});

test("PUT: editar título/nicho de foto enviada vale; inventar foto ou mudar medidas não", async () => {
  const env = makeEnv(key);
  const it = (await (await postPhoto(env, dona, { meta: META(0) })).json()).config.photos.added[0];
  const base = (rev, added) => goodConfig({ rev, photos: { hidden: [], added } });
  let r = await put(env, base(1, [{ ...it, t: "Novo título", n: "ensaios" }])); assert.equal(r.status, 200);
  let c = await loadConfig(env); assert.equal(c.photos.added[0].t, "Novo título"); assert.equal(c.photos.added[0].n, "ensaios");
  assert.equal((await put(env, base(2, [{ ...c.photos.added[0] }, { id: "uzzzzzzzzzz", n: "festa", t: "Falsa", a: "x", w: 500, h: 500 }]))).status, 400, "id inventado");
  assert.equal((await put(env, base(2, [{ ...c.photos.added[0], w: 999 }]))).status, 400, "medidas trocadas");
  assert.equal((await put(env, base(2, [{ ...c.photos.added[0], n: "outro" }]))).status, 400);
  assert.match((await env.ANZA_KV.get("audit", "json"))[0].changes.join(), /Foto editada/);
});

test("PUT: excluir foto enviada apaga os arquivos do KV", async () => {
  const env = makeEnv(key);
  const it = (await (await postPhoto(env, dona, { meta: META(0) })).json()).config.photos.added[0];
  assert.equal((await getMedia(env, `${it.id}-480.jpg`)).status, 200);
  const r = await put(env, goodConfig({ rev: 1, photos: { hidden: [], added: [] } }));
  assert.equal(r.status, 200); assert.match((await r.json()).changes.join(), /Foto excluída/);
  for (const s of ["480", "800", "full"]) assert.equal((await getMedia(env, `${it.id}-${s}.jpg`)).status, 404);
});

test("media: nomes estranhos, outras chaves do KV e caminhos viram 404", async () => {
  const env = makeEnv(key);
  await env.ANZA_KV.put("config", JSON.stringify(goodConfig({ rev: 1 })));
  for (const n of ["config", "audit", "m:uaaaaaaaaaa:480", "../config", "uaaaaaaaaaa-480.png", "uaaaaaaaaaa-1000.jpg", "uaaaaaaaaaa-480.jpg", "hero-aaaaaaaaaa.mp4", "u-480.jpg", "%2e%2e", ""]) assert.equal((await getMedia(env, n)).status, 404, n);
  assert.equal((await mediaApi.onRequest({ request: new Request(ORIGIN + "/media/x", { method: "POST" }), env })).status, 405);
});

test("vídeo do topo: envio, Range (206/416), troca apaga o antigo e remover apaga o arquivo", async () => {
  const env = makeEnv(key);
  const data = mp4(1000); data[500] = 99;
  const r = await postHero(env, dona, data);
  assert.equal(r.status, 200); const j = await r.json(); const hero = j.config.videos.hero;
  assert.match(hero.name, /^hero-[a-z0-9]{10}\.mp4$/); assert.equal(hero.size, 1000);
  const full = await getMedia(env, hero.name);
  assert.equal(full.status, 200); assert.equal(full.headers.get("Content-Type"), "video/mp4"); assert.equal(full.headers.get("Accept-Ranges"), "bytes");
  const part = await getMedia(env, hero.name, { Range: "bytes=500-509" });
  assert.equal(part.status, 206); assert.equal(part.headers.get("Content-Range"), "bytes 500-509/1000"); assert.equal(new Uint8Array(await part.arrayBuffer())[0], 99);
  assert.equal((await getMedia(env, hero.name, { Range: "bytes=-100" })).headers.get("Content-Range"), "bytes 900-999/1000");
  assert.equal((await getMedia(env, hero.name, { Range: "bytes=5000-" })).status, 416);
  const r2 = await postHero(env, dona, mp4(300)); const h2 = (await r2.json()).config.videos.hero;
  assert.notEqual(h2.name, hero.name); assert.equal((await getMedia(env, hero.name)).status, 404, "antigo apagado");
  assert.equal((await put(env, goodConfig({ rev: 2, videos: { items: [], hero: h2 } }))).status, 200, "manter vale");
  const rm = await put(env, goodConfig({ rev: 2, videos: { items: [], hero: null } }));
  assert.equal(rm.status, 200); assert.equal((await getMedia(env, h2.name)).status, 404);
});

test("vídeo do topo: recusa não-MP4, grande demais, sem login/CSRF e versão velha; não dá para inventar pelo PUT", async () => {
  const env = makeEnv(key);
  assert.equal((await postHero(env, dona, new Uint8Array(200))).status, 400, "não é mp4");
  assert.equal((await postHero(env, dona, mp4(), { len: LIMITS.heroBytes + 1 })).status, 413);
  assert.equal((await postHero(env, undefined, mp4())).status, 401);
  assert.equal((await postHero(env, intruso, mp4())).status, 403);
  assert.equal((await postHero(env, dona, mp4(), { csrf: false })).status, 403);
  assert.equal((await postHero(env, dona, mp4(), { rev: 9 })).status, 409);
  assert.equal((await postHero(env, dona, mp4(), { headers: { "Content-Type": "text/html" } })).status, 403);
  for (const name of ["hero-abcdefghij.mp4", "../x.mp4", "hero-x.mp4"]) assert.equal((await put(env, goodConfig({ videos: { items: [], hero: { name, size: 10 } } }))).status, 400, name);
  assert.equal((await loadConfig(env)).videos.hero, null);
});

test("diff e visão pública descrevem textos, fotos e vídeos", () => {
  const a = validate(goodConfig()).value;
  const b = validate(goodConfig({ texts: { hero_title: "Outro título" }, videos: { items: [{ id: "dQw4w9WgXcQ", t: "Filme A" }], hero: null } })).value;
  const d = diff(a, b).join(" | ");
  assert.match(d, /Texto alterado: Título principal/); assert.match(d, /Vídeo adicionado: Filme A/);
  assert.match(diff(b, a).join(" | "), /Texto restaurado ao padrão/);
  const v = publicView({ ...b, rev: 1 });
  assert.equal(v.texts.hero_title, "Outro título"); assert.equal(v.videos.items[0].id, "dQw4w9WgXcQ"); assert.equal(v.videos.hero, null);
});

test("padrões dos textos batem com o que está escrito no index.html", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const dec = (s) => s.replace(/&amp;/g, "&");
  for (const t of TEXTS) {
    const m = new RegExp(`<([a-z0-9]+)[^>]*data-tx="${t.k}"[^>]*>([^<]*)<`).exec(html);
    assert.ok(m, "falta data-tx no index.html: " + t.k);
    assert.equal(dec(m[2]).trim(), t.def, t.k);
    assert.ok(t.def.length <= t.max, "padrão maior que o limite: " + t.k);
  }
  const chips = NICHES.map(([s, n]) => html.includes(`href="#nicho-${s}"`) && html.includes(`id="nicho-${s}"`));
  assert.ok(chips.every(Boolean));
});
