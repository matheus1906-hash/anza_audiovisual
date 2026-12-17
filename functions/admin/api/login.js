// POST /admin/api/login {usuario, senha}: entra com usuário e senha (sem e-mail e sem código).
// Proteções: senha guardada só como hash PBKDF2 (variável secreta), cookie assinado/HttpOnly/SameSite=Strict,
// tempo de resposta igual para usuário inexistente e bloqueio temporário depois de várias tentativas erradas.
import { adminUsers, checkPassword, makeSession, sessionCookie, sessionReady } from "../../_lib/auth.js";
import { csrfOk, fail, json } from "../../_lib/http.js";

const WINDOW = 15 * 60, MAX_IP = 5, MAX_USER = 12;
const ipOf = (r) => (r.headers.get("CF-Connecting-IP") || "local").slice(0, 64);
// O KV não tem operação atômica: pedidos simultâneos leriam o mesmo contador. Dentro de uma mesma instância
// os acessos à mesma chave são enfileirados, o que fecha a brecha das rajadas (o limite entre instâncias é "melhor esforço").
const filas = new Map();
function emFila(key, fn) {
  const prev = filas.get(key) || Promise.resolve();
  const next = prev.then(fn, fn);
  filas.set(key, next);
  next.finally(() => { if (filas.get(key) === next) filas.delete(key); }).catch(() => {});
  return next;
}
const bumpOrBlocked = (env, key, max, bump) => emFila(key, async () => {
  const cur = (await env.ANZA_KV.get(key, "json")) || { n: 0 };
  if (bump) { cur.n++; await env.ANZA_KV.put(key, JSON.stringify(cur), { expirationTtl: WINDOW }); }
  return cur.n >= max;
});

export async function onRequestPost({ request, env }) {
  if (!csrfOk(request)) return fail(403, "Pedido recusado.");
  if (!sessionReady(env) || !Object.keys(adminUsers(env)).length) return fail(503, "O login por senha ainda não foi configurado no Cloudflare (ADMIN_USERS e SESSION_SECRET).");
  if (Number(request.headers.get("Content-Length") || 0) > 2000) return fail(413, "Pedido grande demais.");
  let b; try { b = JSON.parse(await request.text()); } catch (_) { return fail(400, "JSON inválido."); }
  const user = typeof b.usuario === "string" ? b.usuario.trim().toLowerCase().slice(0, 60) : "", pass = typeof b.senha === "string" ? b.senha : "";
  if (!user || !pass || pass.length > 200) return fail(400, "Informe usuário e senha.");
  const kIp = "rl:ip:" + ipOf(request), kUser = "rl:u:" + user.replace(/[^a-z0-9._-]/g, "_");
  // Conta a tentativa ANTES de conferir a senha (o sucesso zera o contador). Passou do limite = bloqueado, mesmo com a senha certa.
  try {
    const [porIp, porUsuario] = [await bumpOrBlocked(env, kIp, MAX_IP + 1, true), await bumpOrBlocked(env, kUser, MAX_USER + 1, true)];
    if (porIp || porUsuario) return fail(429, "Muitas tentativas. Aguarde 15 minutos e tente de novo.", { "Retry-After": String(WINDOW) });
  } catch (_) { return fail(503, "Não foi possível verificar o login agora. Tente de novo em instantes."); }
  const r = await checkPassword(env, user, pass);
  if (!r.ok) return fail(401, "Usuário ou senha incorretos.");
  try { await env.ANZA_KV.delete(kIp); await env.ANZA_KV.delete(kUser); } catch (_) {}
  return json({ ok: true, user: r.user, role: r.role }, 200, { "Set-Cookie": sessionCookie(await makeSession(env, r.user)) });
}
export const onRequest = () => fail(405, "Método não permitido.", { Allow: "POST" });
