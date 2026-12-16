// GET /admin/api/config: configuração completa. PUT /admin/api/config: salva (com rev, para duas pessoas não se sobrescreverem).
import { authenticate } from "../../_lib/auth.js";
import { diff, loadConfig, saveConfig, validate } from "../../_lib/config.js";
import { dropMedia } from "../../_lib/media.js";
import { NICHES, TEXTS } from "../../_lib/texts.js";
import { csrfOk, fail, json, MAX_BODY } from "../../_lib/http.js";

export async function onRequestGet({ request, env }) {
  const a = await authenticate(request, env);
  if (!a.ok) return fail(a.status, a.status === 401 ? "Faça login." : "Sem permissão.");
  return json({ config: await loadConfig(env), me: { email: a.email, role: a.role }, schema: { texts: TEXTS, niches: NICHES.map((n) => [n[0], n[1]]) } });
}

export async function onRequestPut({ request, env }) {
  const a = await authenticate(request, env);
  if (!a.ok) return fail(a.status, a.status === 401 ? "Faça login." : "Sem permissão.");
  if (!csrfOk(request)) return fail(403, "Pedido recusado.");
  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("application/json")) return fail(415, "Envie JSON.");
  const len = Number(request.headers.get("Content-Length") || 0);
  if (len > MAX_BODY) return fail(413, "Pedido grande demais.");
  const body = await request.text();
  if (body.length > MAX_BODY) return fail(413, "Pedido grande demais.");
  let input;
  try { input = JSON.parse(body); } catch (_) { return fail(400, "JSON inválido."); }
  const current = await loadConfig(env);
  const v = validate(input, current);
  if (!v.ok) return json({ error: "Dados inválidos.", fields: v.errors }, 400);
  if (!input || input.rev !== current.rev) return json({ error: "Outra pessoa salvou antes. Recarregue a página.", rev: current.rev }, 409);
  const changes = diff(current, v.value);
  if (!changes.length) return json({ config: current, changes: [] });
  const saved = await saveConfig(env, { ...v.value, rev: current.rev }, a, changes);
  // arquivos de fotos excluídas e do vídeo do topo trocado/removido saem do armazenamento (se falhar, só sobra lixo invisível)
  const gone = current.photos.added.filter((x) => !saved.photos.added.some((y) => y.id === x.id)).map((x) => x.id);
  const heroGone = current.videos.hero && (!saved.videos.hero || saved.videos.hero.name !== current.videos.hero.name) ? current.videos.hero.name : null;
  await dropMedia(env, gone, heroGone);
  return json({ config: saved, changes });
}

export const onRequest = () => fail(405, "Método não permitido.", { Allow: "GET, PUT" });
