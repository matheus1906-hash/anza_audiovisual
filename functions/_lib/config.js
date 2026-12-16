// Configuração do site: valores padrão, validação estrita, histórico e armazenamento no KV (binding ANZA_KV).
import { NICHE_SLUGS, TEXT_BY_KEY } from "./texts.js";

export const LIMITS = Object.freeze({ photos: 150, videos: 12, heroBytes: 20 * 1024 * 1024 });
export const DEFAULTS = Object.freeze({
  rev: 0, updatedAt: null, updatedBy: null,
  maintenance: { on: false, title: "Voltamos já", message: "Estamos fazendo uma manutenção rápida no site. Para falar com a ANZA agora, chame no WhatsApp." },
  banner: { on: false, text: "" },
  contacts: { wa: "5564981025380", instagram: "anza.wedding", youtube: "@anzaaudiovisual" },
  texts: {},
  photos: { hidden: [], added: [] },
  videos: { items: [], hero: null },
});

const LINK = /(https?:|www\.|\b[\w-]+\.(com|net|org|ru|xyz|top|click|link|info|biz|site|online|shop|app)\b|bit\.ly|t\.me|wa\.me)/i;
const SLUG = /^[a-z0-9-]{1,40}$/;
const PHOTO_ID = /^u[a-z0-9]{8,14}$/;
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const HERO_NAME = /^hero-[a-z0-9]{8,14}\.mp4$/;

// Normaliza (NFKC) e troca por espaço: controle, invisíveis, bidi e símbolos de marcação. Só números, sem escapes.
export function clean(value) {
  let out = "";
  for (const ch of String(value).normalize("NFKC")) {
    const c = ch.codePointAt(0);
    const ruim = c < 32 || (c >= 127 && c <= 159) || (c >= 0x200b && c <= 0x200f) || (c >= 0x2028 && c <= 0x202e) ||
      (c >= 0x2060 && c <= 0x206f) || c === 0xfeff || "<>`{}\\|".includes(ch);
    out += ruim ? " " : ch;
  }
  return out.replace(/\s+/g, " ").trim();
}

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

// "current" (opcional) é a configuração salva: com ela, fotos adicionadas e o vídeo do topo não podem ser inventados,
// só mantidos, editados (título, nicho) ou removidos. Quem cria fotos e vídeo é o envio de arquivo, nunca este formulário.
export function validate(input, current) {
  const errors = {};
  const e = (path, msg) => { errors[path] = msg; };
  const src = isObj(input) ? input : {};
  const m = isObj(src.maintenance) ? src.maintenance : {};
  const b = isObj(src.banner) ? src.banner : {};
  const c = isObj(src.contacts) ? src.contacts : {};
  const p = isObj(src.photos) ? src.photos : {};
  const vd = isObj(src.videos) ? src.videos : {};
  const out = {
    maintenance: { on: false, title: "", message: "" },
    banner: { on: false, text: "" },
    contacts: { wa: "", instagram: "", youtube: "" },
    texts: {},
    photos: { hidden: [], added: [] },
    videos: { items: [], hero: null },
  };

  const bool = (v, path) => { if (typeof v !== "boolean") { e(path, "Valor inválido."); return false; } return v; };
  const text = (v, path, min, max) => {
    if (typeof v !== "string") { e(path, "Texto inválido."); return ""; }
    const t = clean(v);
    if (t.length < min || t.length > max) e(path, min ? `Use de ${min} a ${max} caracteres.` : `Use até ${max} caracteres.`);
    else if (LINK.test(t)) e(path, "Por segurança, não coloque links aqui.");
    return t;
  };

  out.maintenance.on = bool(m.on, "maintenance.on");
  out.maintenance.title = text(m.title, "maintenance.title", 2, 60);
  out.maintenance.message = text(m.message, "maintenance.message", 0, 300);
  out.banner.on = bool(b.on, "banner.on");
  out.banner.text = text(b.text, "banner.text", out.banner.on ? 3 : 0, 140);

  const wa = typeof c.wa === "string" && /^[\d\s()+-]{8,24}$/.test(c.wa) ? c.wa.replace(/\D/g, "") : "";
  if (!/^\d{10,15}$/.test(wa)) e("contacts.wa", "Informe o número com DDI e DDD, só números (ex.: 5564981025380).");
  out.contacts.wa = wa;
  const ig = typeof c.instagram === "string" ? c.instagram.trim().replace(/^@/, "") : "";
  if (!/^[A-Za-z0-9._]{1,30}$/.test(ig)) e("contacts.instagram", "Use só letras, números, ponto e sublinhado (até 30).");
  out.contacts.instagram = ig;
  let yt = typeof c.youtube === "string" ? c.youtube.trim() : "";
  if (yt && yt[0] !== "@") yt = "@" + yt;
  if (!/^@[A-Za-z0-9._-]{3,50}$/.test(yt)) e("contacts.youtube", "Use o @ do canal, com 3 a 50 letras, números, ponto, hífen ou sublinhado.");
  out.contacts.youtube = yt;

  if (!Array.isArray(p.hidden) || p.hidden.length > 200) e("photos.hidden", "Lista de fotos inválida.");
  else if (!p.hidden.every((s) => typeof s === "string" && SLUG.test(s))) e("photos.hidden", "Identificador de foto inválido.");
  else out.photos.hidden = [...new Set(p.hidden)].sort();

  // textos editáveis: só chaves conhecidas; vazio ou igual ao padrão volta ao texto original do site
  if (src.texts !== undefined && !isObj(src.texts)) e("texts", "Textos inválidos.");
  else for (const [k, v] of Object.entries(src.texts || {})) {
    const def = Object.hasOwn(TEXT_BY_KEY, k) ? TEXT_BY_KEY[k] : null;
    if (!def) { e("texts", "Texto desconhecido."); continue; }
    if (typeof v !== "string") { e("texts." + k, "Texto inválido."); continue; }
    const t = clean(v);
    if (!t || t === def.def) continue;
    if (t.length > def.max) e("texts." + k, `Use até ${def.max} caracteres.`);
    else if (LINK.test(t)) e("texts." + k, "Por segurança, não coloque links aqui.");
    else out.texts[k] = t;
  }

  // fotos enviadas pela dona
  const addedIn = p.added === undefined ? [] : p.added;
  if (!Array.isArray(addedIn) || addedIn.length > LIMITS.photos) e("photos.added", "Lista de fotos enviadas inválida.");
  else {
    const seen = new Set();
    addedIn.forEach((it, i) => {
      const at = `photos.added.${i}`;
      if (!isObj(it) || typeof it.id !== "string" || !PHOTO_ID.test(it.id) || seen.has(it.id)) return e(at, "Foto inválida.");
      seen.add(it.id);
      const old = current && current.photos.added.find((x) => x.id === it.id);
      if (current && !old) return e(at, "Essa foto não existe. Envie-a pelo botão de adicionar.");
      if (!NICHE_SLUGS.includes(it.n)) return e(at + ".n", "Escolha um nicho da lista.");
      const t = text(it.t, at + ".t", 1, 60), a = typeof it.a === "string" && it.a.trim() ? text(it.a, at + ".a", 1, 160) : t;
      const wh = (v) => Number.isInteger(v) && v >= 100 && v <= 6000;
      if (!wh(it.w) || !wh(it.h) || (old && (old.w !== it.w || old.h !== it.h))) return e(at, "Tamanho da foto inválido.");
      out.photos.added.push({ id: it.id, n: it.n, t, a, w: it.w, h: it.h });
    });
  }

  // vídeos: links do YouTube (só o código de 11 caracteres) e o vídeo do topo (arquivo já enviado)
  const items = vd.items === undefined ? [] : vd.items;
  if (!Array.isArray(items) || items.length > LIMITS.videos) e("videos.items", `Use até ${LIMITS.videos} vídeos.`);
  else {
    const seen = new Set();
    items.forEach((it, i) => {
      const at = `videos.items.${i}`;
      if (!isObj(it) || typeof it.id !== "string" || !YT_ID.test(it.id)) return e(at, "Código de vídeo inválido.");
      if (seen.has(it.id)) return e(at, "Esse vídeo já está na lista.");
      seen.add(it.id);
      out.videos.items.push({ id: it.id, t: text(it.t, at + ".t", 0, 80) });
    });
  }
  const h = vd.hero === undefined ? null : vd.hero;
  if (h !== null) {
    const same = current && current.videos.hero && isObj(h) && h.name === current.videos.hero.name;
    if (!isObj(h) || typeof h.name !== "string" || !HERO_NAME.test(h.name) || (current && !same)) e("videos.hero", "Vídeo do topo inválido. Envie o arquivo pelo botão de enviar.");
    else if (!Number.isInteger(h.size) || h.size < 1 || h.size > LIMITS.heroBytes) e("videos.hero", "Tamanho do vídeo inválido.");
    else out.videos.hero = { name: h.name, size: h.size };
  }

  return { ok: Object.keys(errors).length === 0, errors, value: out };
}

export function publicView(cfg) {
  return {
    rev: cfg.rev,
    maintenance: { on: cfg.maintenance.on },
    banner: { on: cfg.banner.on, text: cfg.banner.on ? cfg.banner.text : "" },
    contacts: { ...cfg.contacts },
    texts: { ...cfg.texts },
    photos: { hidden: [...cfg.photos.hidden], added: cfg.photos.added.map((x) => ({ ...x })) },
    videos: { items: cfg.videos.items.map((x) => ({ ...x })), hero: cfg.videos.hero ? cfg.videos.hero.name : null },
  };
}

const short = (v) => { const s = String(v); return s.length > 40 ? s.slice(0, 37) + "..." : s; };
const yn = (v) => (v ? "sim" : "não");
export function diff(a, b) {
  const out = [];
  if (a.maintenance.on !== b.maintenance.on) out.push(`Modo manutenção: ${yn(a.maintenance.on)} → ${yn(b.maintenance.on)}`);
  if (a.maintenance.title !== b.maintenance.title) out.push(`Título da manutenção: "${short(b.maintenance.title)}"`);
  if (a.maintenance.message !== b.maintenance.message) out.push("Mensagem da manutenção alterada");
  if (a.banner.on !== b.banner.on) out.push(`Aviso no topo: ${yn(a.banner.on)} → ${yn(b.banner.on)}`);
  if (a.banner.text !== b.banner.text) out.push(`Texto do aviso: "${short(b.banner.text)}"`);
  for (const k of ["wa", "instagram", "youtube"]) if (a.contacts[k] !== b.contacts[k]) out.push(`Contato ${k}: ${short(a.contacts[k])} → ${short(b.contacts[k])}`);
  const add = b.photos.hidden.filter((s) => !a.photos.hidden.includes(s));
  const del = a.photos.hidden.filter((s) => !b.photos.hidden.includes(s));
  if (add.length) out.push(`Fotos ocultadas: ${add.join(", ")}`);
  if (del.length) out.push(`Fotos reexibidas: ${del.join(", ")}`);
  for (const k of new Set([...Object.keys(a.texts), ...Object.keys(b.texts)])) {
    if (a.texts[k] !== b.texts[k]) out.push(b.texts[k] === undefined ? `Texto restaurado ao padrão: ${TEXT_BY_KEY[k].label}` : `Texto alterado: ${TEXT_BY_KEY[k].label}`);
  }
  const ids = (l) => new Map(l.map((x) => [x.id, x]));
  const A = ids(a.photos.added), B = ids(b.photos.added);
  for (const [id, x] of A) if (!B.has(id)) out.push(`Foto excluída: ${short(x.t)}`);
  for (const [id, x] of B) {
    const o = A.get(id);
    if (!o) out.push(`Foto adicionada: ${short(x.t)} (${x.n})`);
    else if (o.t !== x.t || o.a !== x.a || o.n !== x.n) out.push(`Foto editada: ${short(x.t)}`);
  }
  const va = a.videos.items.map((x) => x.id), vb = b.videos.items.map((x) => x.id);
  for (const x of b.videos.items) if (!va.includes(x.id)) out.push(`Vídeo adicionado: ${short(x.t || x.id)}`);
  for (const x of a.videos.items) if (!vb.includes(x.id)) out.push(`Vídeo removido: ${short(x.t || x.id)}`);
  const common = (l, m) => l.filter((x) => m.includes(x));
  if (common(va, vb).join() !== common(vb, va).join()) out.push("Ordem dos vídeos alterada");
  for (const x of b.videos.items) { const o = a.videos.items.find((y) => y.id === x.id); if (o && o.t !== x.t) out.push(`Título do vídeo alterado: ${short(x.t || x.id)}`); }
  const ha = a.videos.hero && a.videos.hero.name, hb = b.videos.hero && b.videos.hero.name;
  if (ha !== hb) out.push(hb ? "Vídeo do topo trocado" : "Vídeo do topo removido");
  return out;
}

// ---- armazenamento (KV) ----
export async function loadConfig(env) {
  const raw = await env.ANZA_KV.get("config", "json");
  if (!raw) return structuredClone(DEFAULTS);
  const v = validate(raw);
  const rev = Number.isInteger(raw.rev) && raw.rev >= 0 ? raw.rev : 0;
  const base = v.ok ? v.value : structuredClone(DEFAULTS); // dado corrompido nunca chega ao site
  return { ...base, rev, updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt.slice(0, 40) : null, updatedBy: typeof raw.updatedBy === "string" ? raw.updatedBy.slice(0, 120) : null };
}

export async function loadAudit(env) {
  const raw = await env.ANZA_KV.get("audit", "json");
  return Array.isArray(raw) ? raw.slice(0, 100) : [];
}

export async function saveConfig(env, next, who, changes) {
  const now = new Date().toISOString();
  const cfg = { ...next, rev: next.rev + 1, updatedAt: now, updatedBy: who.email };
  await env.ANZA_KV.put("config", JSON.stringify(cfg));
  const audit = await loadAudit(env);
  audit.unshift({ t: now, by: who.email, role: who.role, changes });
  await env.ANZA_KV.put("audit", JSON.stringify(audit.slice(0, 100)));
  return cfg;
}
