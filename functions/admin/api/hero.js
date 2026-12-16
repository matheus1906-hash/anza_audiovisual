// POST /admin/api/hero?rev=N: envia o vídeo do topo (MP4, até 20 MB) e já o coloca no site. Para remover, use o painel (salvar).
import { authenticate } from "../../_lib/auth.js";
import { LIMITS, loadConfig, saveConfig, validate } from "../../_lib/config.js";
import { csrfUpload, fail, json } from "../../_lib/http.js";
import { dropMedia, isMp4, randomId, videoKey } from "../../_lib/media.js";

export async function onRequestPost({ request, env }) {
  const a = await authenticate(request, env);
  if (!a.ok) return fail(a.status, a.status === 401 ? "Faça login." : "Sem permissão.");
  if (!csrfUpload(request, "video/mp4")) return fail(403, "Pedido recusado.");
  const len = Number(request.headers.get("Content-Length") || 0);
  if (!len) return fail(411, "Tamanho do arquivo ausente.");
  if (len > LIMITS.heroBytes) return fail(413, "Vídeo grande demais. O limite é 20 MB; comprima o vídeo e tente de novo.");
  const rev = Number(new URL(request.url).searchParams.get("rev"));
  const current = await loadConfig(env);
  if (!Number.isInteger(rev) || rev !== current.rev) return json({ error: "Outra pessoa salvou antes. Recarregue a página.", rev: current.rev }, 409);
  const u8 = new Uint8Array(await request.arrayBuffer());
  if (u8.length > LIMITS.heroBytes) return fail(413, "Vídeo grande demais. O limite é 20 MB.");
  if (!isMp4(u8)) return fail(400, "O arquivo precisa ser um vídeo MP4.");
  const name = randomId("hero-", 10) + ".mp4";
  const prev = current.videos.hero && current.videos.hero.name;
  const v = validate({ ...current, videos: { ...current.videos, hero: { name, size: u8.length } } }, { ...current, videos: { ...current.videos, hero: { name, size: u8.length } } });
  if (!v.ok) return json({ error: "Dados inválidos.", fields: v.errors }, 400);
  try {
    await env.ANZA_KV.put(videoKey(name), u8);
    const saved = await saveConfig(env, { ...v.value, rev: current.rev }, a, [prev ? "Vídeo do topo trocado" : "Vídeo do topo enviado"]);
    if (prev) await dropMedia(env, [], prev);
    return json({ config: saved });
  } catch (_) {
    await dropMedia(env, [], name);
    return fail(500, "Não foi possível guardar o vídeo. Tente de novo.");
  }
}

export const onRequest = () => fail(405, "Método não permitido.", { Allow: "POST" });
