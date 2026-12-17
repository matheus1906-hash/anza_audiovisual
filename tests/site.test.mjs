// Testes estáticos do site público: estrutura, CSP coerente e módulos JS ligados corretamente.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const read = (f) => readFile(new URL("../" + f, import.meta.url), "utf8");
const html = await read("index.html");
const css = await read("css/site.css");
const headers = await read("_headers");
const vercel = JSON.parse(await read("vercel.json"));

const cspDe = (txt) => txt.match(/Content-Security-Policy[^\n]*?(default-src[^\n"]*)/)?.[1]?.trim();
const metaCsp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];

test("index.html não tem script nem estilo embutido (só JSON-LD)", () => {
  const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
  for (const [, attrs, body] of scripts) {
    if (/application\/ld\+json/.test(attrs)) continue;
    assert.match(attrs, /src="/, "script embutido encontrado: " + body.slice(0, 60));
  }
  assert.equal(/<style[\s>]/.test(html), false, "tag <style> embutida");
  assert.equal(/\son\w+\s*=/.test(html.replace(/<script[\s\S]*?<\/script>/g, "")), false, "atributo de evento (onclick etc.)");
});

test("CSP do site: sem hash, sem unsafe-inline/unsafe-eval em scripts", () => {
  assert.match(metaCsp, /script-src 'self';/);
  assert.equal(/script-src[^;]*(unsafe-inline|unsafe-eval|https?:)/.test(metaCsp), false);
  assert.match(metaCsp, /object-src 'none'/);
  assert.match(metaCsp, /base-uri 'none'/);
  assert.match(metaCsp, /require-trusted-types-for 'script'/);
});

test("CSP da meta, do _headers e do vercel.json são idênticas", () => {
  const h = cspDe(headers.split("\n/index.html")[1]);
  assert.equal(h.replace(/;?\s*frame-ancestors[^;]*/, "").replace(/;\s*upgrade-insecure-requests/, ""), metaCsp.replace(/;\s*upgrade-insecure-requests/, ""));
  const v = vercel.headers.find((x) => x.source === "/").headers.find((x) => x.key === "Content-Security-Policy").value;
  assert.equal(v.replace(/;?\s*frame-ancestors[^;]*/, "").replace(/;\s*upgrade-insecure-requests/, ""), metaCsp.replace(/;\s*upgrade-insecure-requests/, ""));
});

test("o CSS não usa efeitos que travam a rolagem", () => {
  assert.equal(/backdrop-filter/.test(css), false);
  assert.equal(/mix-blend-mode/.test(css), false);
  assert.equal(/filter:\s*blur/.test(css), false);
});

test("cursor é a logo da ANZA e não há anel de cursor", () => {
  assert.match(css, /--cur:url\("data:image\/svg\+xml,/);
  assert.equal(/\.cur[\s.{,:]/.test(css), false);
  assert.equal(/id="cur"/.test(html), false);
});

test("grade: fotos com a mesma proporção, sem colunas desencontradas", () => {
  assert.match(css, /\.card\{[^}]*aspect-ratio:4\/5/);
  assert.equal(/\.grid\{[^}]*columns:/.test(css), false);
  assert.equal(/class="card[^"]*"[^>]*style="[^"]*aspect-ratio/.test(html), false);
});

async function listar(dir) {
  const out = [];
  for (const e of await readdir(new URL("../" + dir, import.meta.url), { withFileTypes: true })) {
    const p = dir + "/" + e.name;
    if (e.isDirectory()) out.push(...(await listar(p)));
    else if (p.endsWith(".js")) out.push(p);
  }
  return out;
}

test("módulos JS: todo import existe e só importa o que o módulo exporta", async () => {
  const files = await listar("js");
  const exportsDe = {};
  for (const f of files) {
    const t = await read(f);
    const nomes = new Set();
    for (const m of t.matchAll(/export const ([$\w]+)(?:=[^;]*?)?(?:[;,]|$)/gm)) nomes.add(m[1]);
    for (const m of t.matchAll(/export const [^\n]*?[;,]\s*([$\w]+)=/g)) nomes.add(m[1]);
    for (const m of t.matchAll(/export const [^=\n]+=[^\n]*?,([$\w]+)=/g)) nomes.add(m[1]);
    if (/export default/.test(t)) nomes.add("default");
    exportsDe[f] = nomes;
  }
  for (const f of files) {
    const t = await read(f);
    for (const m of t.matchAll(/import\s+(?:\{([^}]*)\}|(\w+))\s+from\s+"([^"]+)"/g)) {
      const alvo = path.posix.normalize(path.posix.join(path.posix.dirname(f), m[3]));
      assert.ok(exportsDe[alvo], `${f}: importa ${m[3]} que não existe`);
      if (m[1]) for (const n of m[1].split(",").map((s) => s.trim()).filter(Boolean)) assert.ok(exportsDe[alvo].has(n), `${f}: ${n} não é exportado por ${alvo}`);
      else assert.ok(exportsDe[alvo].has("default"), `${f}: ${alvo} sem export default`);
    }
  }
});

test("main.js liga todos os recursos de js/features", async () => {
  const main = await read("js/main.js");
  const feats = (await listar("js/features")).map((f) => path.posix.basename(f));
  for (const f of feats) assert.ok(main.includes(`./features/${f}`), `main.js não importa ${f}`);
});

test("nenhum módulo usa eval, new Function, innerHTML nem document.write", async () => {
  for (const f of await listar("js")) {
    const t = await read(f);
    assert.equal(/\beval\s*\(|new Function|\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML|document\.write/.test(t), false, f);
  }
});
