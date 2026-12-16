// POST /admin/api/photos: envia UMA foto já reduzida pelo navegador (3 tamanhos JPEG) e a inclui no portfólio.
// multipart: meta (JSON: rev, n, t, a), f480, f800, ffull. As dimensões declaradas precisam bater com o arquivo.
import { authenticate } from "../../_lib/auth.js";
import { LIMITS, loadConfig, saveConfig, validate } from "../../_lib/config.js";
import { csrfUpload, fail, json, MAX_PHOTO_BODY } from "../../_lib/http.js";
import { dropMedia, jpegLimit, jpegSize, photoKey, randomId, SIZES } from "../../_lib/media.js";

export async function onRequestPost({ request, env }) {
  const a = await authenticate(request, env);
  if (!a.ok) return fail(a.status, a.status === 401 ? "Faça login." : "Sem permissão.");
  if (!csrfUpload(request, "multipart/form-data")) return fail(403, "Pedido recusado.");
  const len = Number(request.headers.get("Content-Length") || 0);
  if (!len || len > MAX_PHOTO_BODY) return fail(413, "Arquivo grande demais. A foto é reduzida antes do envio; tente outra imagem.");
  let form;
  try { form = await request.formData(); } catch (_) { return fail(400, "Envio inválido."); }
  let meta;
  try { const m = form.get("meta"); if (typeof m !== "string" || m.length > 2000) throw 0; meta = JSON.parse(m); } catch (_) { return fail(400, "Dados da foto inválidos."); }
  if (!meta || typeof meta !== "object") return fail(400, "Dados da foto inválidos.");

  const files = {};
  for (const s of SIZES) {
    const f = form.get("f" + s);
    if (!f || typeof f === "string" || typeof f.arrayBuffer !== "function") return fail(400, "Faltou um dos tamanhos da foto.");
    if (f.size > jpegLimit(s)) return fail(413, "Foto pesada demais depois de reduzida. Tente uma imagem menor.");
    const u8 = new Uint8Array(await f.arrayBuffer()), dim = jpegSize(u8);
    if (!dim) return fail(400, "Só JPEG é aceito (o painel converte sozinho).");
    files[s] = { u8, dim };
  }
  const full = files.full.dim;
  if (full.w < 200 || full.h < 200) return fail(400, "Foto pequena demais (mínimo 200 px).");
  for (const s of ["480", "800"]) {
    const d = files[s].dim; // a proporção precisa ser a mesma (tolerância de arredondamento)
    if (Math.abs(d.w / d.h - full.w / full.h) > 0.02) return fail(400, "Os tamanhos da foto não combinam entre si.");
  }

  const current = await loadConfig(env);
  if (meta.rev !== current.rev) return json({ error: "Outra pessoa salvou antes. Recarregue a página.", rev: current.rev }, 409);
  if (current.photos.added.length >= LIMITS.photos) return fail(400, `Limite de ${LIMITS.photos} fotos enviadas atingido. Exclua alguma antes.`);

  const id = randomId("u", 10);
  const item = { id, n: meta.n, t: meta.t, a: meta.a || "", w: full.w, h: full.h };
  const next = { ...current, photos: { ...current.photos, added: [...current.photos.added, item] } };
  const v = validate(next, { ...current, photos: { ...current.photos, added: [...current.photos.added, item] } });
  if (!v.ok) return json({ error: "Dados inválidos.", fields: v.errors }, 400);

  try {
    for (const s of SIZES) await env.ANZA_KV.put(photoKey(id, s), files[s].u8);
    const saved = await saveConfig(env, { ...v.value, rev: current.rev }, a, [`Foto adicionada: ${v.value.photos.added.at(-1).t} (${item.n})`]);
    return json({ config: saved, id });
  } catch (_) {
    await dropMedia(env, [id]);
    return fail(500, "Não foi possível guardar a foto. Tente de novo.");
  }
}

export const onRequest = () => fail(405, "Método não permitido.", { Allow: "POST" });
