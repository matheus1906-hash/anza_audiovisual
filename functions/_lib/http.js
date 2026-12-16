// Respostas e proteções comuns das funções (Cloudflare Pages Functions).
export const SEC = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Resource-Policy": "same-origin",
};

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...SEC, ...extra },
  });
}

export const fail = (status, message, extra) => json({ error: message }, status, extra);

// Proteção contra CSRF: o cookie do Access é enviado automaticamente pelo navegador, então toda
// alteração exige origem igual, cabeçalho próprio e JSON (isso força um preflight em outros sites).
export function csrfOk(request) {
  const origin = request.headers.get("Origin");
  if (!origin || origin !== new URL(request.url).origin) return false;
  if (request.headers.get("X-Requested-With") !== "anza-admin") return false;
  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("application/json")) return false;
  const site = request.headers.get("Sec-Fetch-Site");
  if (site && site !== "same-origin") return false;
  return true;
}

// Envio de arquivos (fotos e vídeo): mesma ideia, mas o corpo não é JSON. O cabeçalho próprio exige "preflight" em outros sites.
export function csrfUpload(request, type) {
  const origin = request.headers.get("Origin");
  if (!origin || origin !== new URL(request.url).origin) return false;
  if (request.headers.get("X-Requested-With") !== "anza-admin") return false;
  const site = request.headers.get("Sec-Fetch-Site");
  if (site && site !== "same-origin") return false;
  return (request.headers.get("Content-Type") || "").toLowerCase().startsWith(type);
}

export const MAX_BODY = 64000;
export const MAX_PHOTO_BODY = 7 * 1024 * 1024;
