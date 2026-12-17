// GET /media/<arquivo>: serve as fotos enviadas e o vídeo do topo (guardados no KV). Público, mas só entrega o que está no site.
import { photoKey, videoKey } from "../_lib/media.js";
import { SEC } from "../_lib/http.js";

// Arquivos enviados nunca rodam como página nem script, mesmo se alguém abrir o endereço direto.
const LOCK = { "Content-Security-Policy": "default-src 'none'; sandbox", "X-Frame-Options": "DENY" };

const PHOTO = /^(u[a-z0-9]{8,14})-(480|800|full)\.jpg$/;
const HERO = /^hero-[a-z0-9]{8,14}\.mp4$/;
const notFound = () => new Response("Não encontrado", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...SEC } });

export async function onRequestGet({ request, env, params, waitUntil }) {
  const name = String(params.name || "");
  const edge = typeof caches !== "undefined" && caches.default ? caches.default : null;
  let m = PHOTO.exec(name);
  if (m) {
    if (edge) { const hit = await edge.match(request); if (hit) return hit; }
    const buf = await env.ANZA_KV.get(photoKey(m[1], m[2]), "arrayBuffer");
    if (!buf) return notFound();
    const res = new Response(buf, { headers: { "Content-Type": "image/jpeg", "Content-Length": String(buf.byteLength), "Cache-Control": "public, max-age=31536000, immutable", ...SEC, ...LOCK } });
    if (edge && waitUntil) waitUntil(edge.put(request, res.clone()));
    return res;
  }
  if (HERO.test(name)) {
    const buf = await env.ANZA_KV.get(videoKey(name), "arrayBuffer");
    if (!buf) return notFound();
    const total = buf.byteLength, base = { "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=31536000, immutable", ...SEC, ...LOCK };
    const r = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("Range") || "");
    if (r && (r[1] || r[2])) {
      let start = r[1] ? Number(r[1]) : total - Number(r[2]), end = r[1] && r[2] ? Number(r[2]) : total - 1;
      start = Math.max(0, start); end = Math.min(total - 1, end);
      if (!(start <= end) || start >= total) return new Response(null, { status: 416, headers: { ...base, "Content-Range": `bytes */${total}` } });
      return new Response(buf.slice(start, end + 1), { status: 206, headers: { ...base, "Content-Range": `bytes ${start}-${end}/${total}`, "Content-Length": String(end - start + 1) } });
    }
    return new Response(buf, { headers: { ...base, "Content-Length": String(total) } });
  }
  return notFound();
}

export const onRequest = () => new Response("Método não permitido.", { status: 405, headers: { Allow: "GET", ...SEC } });
