// Valida o login do Cloudflare Access dentro da própria função (segunda trava, além do Access na frente).
// Variáveis de ambiente: TEAM_DOMAIN (ex.: anza.cloudflareaccess.com), POLICY_AUD (AUD tag do aplicativo Access),
// OWNER_EMAILS (dona) e DEV_EMAILS (desenvolvedor), separados por vírgula. Sem elas, ninguém entra.
const enc = new TextEncoder();
const dec = new TextDecoder();

function b64u(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const parse = (bytes) => JSON.parse(dec.decode(bytes));
const norm = (d) => String(d || "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase();
export const teamBase = (env) => "https://" + norm(env.TEAM_DOMAIN);
const bad = (reason) => ({ ok: false, reason });

let cache = { at: 0, keys: null };
async function getKeys(env, force = false) {
  // env.__JWKS é um objeto e só existe nos testes: variáveis do painel do Cloudflare são sempre texto.
  if (env.__JWKS && typeof env.__JWKS === "object") return env.__JWKS.keys;
  const now = Date.now();
  if (cache.keys && !force && now - cache.at < 10 * 60e3) return cache.keys;
  if (cache.keys && force && now - cache.at < 30e3) return cache.keys;
  const r = await fetch(teamBase(env) + "/cdn-cgi/access/certs", { headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error("certs " + r.status);
  const j = await r.json();
  if (!Array.isArray(j.keys)) throw new Error("certs formato");
  cache = { at: now, keys: j.keys };
  return j.keys;
}

export async function verifyJWT(token, env, nowSec = Math.floor(Date.now() / 1000)) {
  try {
    if (typeof token !== "string" || token.length > 4096) return bad("formato");
    const parts = token.split(".");
    if (parts.length !== 3) return bad("formato");
    const header = parse(b64u(parts[0])), claims = parse(b64u(parts[1]));
    if (header.alg !== "RS256" || typeof header.kid !== "string") return bad("cabecalho");
    if (!env.TEAM_DOMAIN || !env.POLICY_AUD) return bad("configuracao");
    let jwk = (await getKeys(env)).find((k) => k.kid === header.kid);
    if (!jwk) jwk = (await getKeys(env, true)).find((k) => k.kid === header.kid);
    if (!jwk || jwk.kty !== "RSA") return bad("chave");
    const key = await crypto.subtle.importKey(
      "jwk", { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const okSig = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64u(parts[2]), enc.encode(parts[0] + "." + parts[1]));
    if (!okSig) return bad("assinatura");
    const leeway = 30;
    if (claims.iss !== teamBase(env)) return bad("iss");
    if (!(Array.isArray(claims.aud) ? claims.aud : [claims.aud]).includes(env.POLICY_AUD)) return bad("aud");
    if (typeof claims.exp !== "number" || claims.exp + leeway < nowSec) return bad("expirado");
    if (typeof claims.nbf === "number" && claims.nbf - leeway > nowSec) return bad("nbf");
    if (typeof claims.email !== "string" || !claims.email) return bad("email");
    return { ok: true, email: claims.email.trim().toLowerCase(), claims };
  } catch (_) {
    return bad("erro");
  }
}

const list = (s) => String(s || "").split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
export function roleFor(email, env) {
  if (list(env.DEV_EMAILS).includes(email)) return "dev";
  if (list(env.OWNER_EMAILS).includes(email)) return "owner";
  return null;
}

export function tokenFrom(request, { cookie = true } = {}) {
  const h = request.headers.get("Cf-Access-Jwt-Assertion");
  if (h) return h;
  if (!cookie) return null;
  const c = request.headers.get("Cookie") || "";
  const m = c.match(/(?:^|;\s*)CF_Authorization=([^;]+)/) || c.match(/(?:^|;\s*)__Host-anza_session=([^;]+)/);
  return m ? m[1] : null;
}

// ---------- login com usuário e senha (sem e-mail, sem código) ----------
// ADMIN_USERS (variável secreta do Cloudflare) = JSON: {"usuario":{"role":"owner"|"dev","hash":"pbkdf2$100000$<sal>$<hash>"}}
// SESSION_SECRET (variável secreta) = texto aleatório com 32+ caracteres, usado para assinar o cookie de sessão.
const SESSION_TTL = 12 * 3600;
const b64 = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export function adminUsers(env) {
  try {
    const o = JSON.parse(env.ADMIN_USERS || "{}"), out = {};
    for (const [u, v] of Object.entries(o)) if (/^[a-z0-9._-]{2,40}$/.test(u) && v && (v.role === "owner" || v.role === "dev") && /^pbkdf2\$\d{4,6}\$[\w-]+\$[\w-]+$/.test(v.hash || "")) out[u] = v;
    return out;
  } catch (_) { return {}; }
}
export async function pbkdf2(password, saltU8, iter) {
  const k = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: saltU8, iterations: iter }, k, 256));
}
export async function makeHash(password, iter = 100000) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${iter}$${b64(salt)}$${b64(await pbkdf2(password, salt, iter))}`;
}
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a[i] || 0) ^ (b[i] || 0); return d === 0; };
const DUMMY = "pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
// confere usuário e senha; gasta o mesmo tempo quando o usuário não existe
export async function checkPassword(env, user, password) {
  const users = adminUsers(env), rec = Object.hasOwn(users, user) ? users[user] : null;
  const [, iter, salt, hash] = (rec ? rec.hash : DUMMY).split("$");
  const got = await pbkdf2(String(password).slice(0, 200), b64u(salt), Math.min(+iter, 100000));
  return rec && same(got, b64u(hash)) ? { ok: true, user, role: rec.role } : { ok: false };
}
const hmacKey = (env) => crypto.subtle.importKey("raw", enc.encode(env.SESSION_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
export const sessionReady = (env) => typeof env.SESSION_SECRET === "string" && env.SESSION_SECRET.length >= 32;
// "k" = sal da senha atual do usuário: trocar a senha (ou o usuário) derruba todas as sessões antigas
const saltOf = (rec) => (rec && rec.hash ? rec.hash.split("$")[2] : "");
export async function makeSession(env, user, now = Math.floor(Date.now() / 1000)) {
  const body = b64(enc.encode(JSON.stringify({ u: user, k: saltOf(adminUsers(env)[user]), exp: now + SESSION_TTL })));
  return `s1.${body}.${b64(new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode("s1." + body))))}`;
}
export async function verifySession(token, env, now = Math.floor(Date.now() / 1000)) {
  try {
    if (!sessionReady(env) || typeof token !== "string" || token.length > 600) return bad("sessao");
    const [v, body, sig] = token.split(".");
    if (v !== "s1" || !body || !sig) return bad("formato");
    if (!(await crypto.subtle.verify("HMAC", await hmacKey(env), b64u(sig), enc.encode("s1." + body)))) return bad("assinatura");
    const p = parse(b64u(body));
    if (typeof p.u !== "string" || typeof p.exp !== "number" || p.exp < now) return bad("expirado");
    return { ok: true, user: p.u, k: typeof p.k === "string" ? p.k : "" };
  } catch (_) { return bad("erro"); }
}
export const sessionCookie = (value, maxAge = SESSION_TTL) => `__Host-anza_session=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;

// 401 = sem login válido; 403 = login válido, mas e-mail fora da lista de administradores.
export async function authenticate(request, env, opts) {
  const token = tokenFrom(request, opts);
  if (!token) return { ok: false, status: 401, reason: "sem login" };
  if (token.startsWith("s1.")) { // sessão por usuário e senha; o papel vem sempre da lista atual (remover o usuário derruba a sessão)
    const s = await verifySession(token, env);
    if (!s.ok) return { ok: false, status: 401, reason: s.reason };
    const rec = adminUsers(env)[s.user];
    return rec && s.k && same(enc.encode(s.k), enc.encode(saltOf(rec))) ? { ok: true, email: s.user, role: rec.role } : { ok: false, status: 401, reason: "usuario removido ou senha trocada" };
  }
  const v = await verifyJWT(token, env);
  if (!v.ok) return { ok: false, status: 401, reason: v.reason };
  const role = roleFor(v.email, env);
  if (!role) return { ok: false, status: 403, reason: "sem permissão" };
  return { ok: true, email: v.email, role };
}
