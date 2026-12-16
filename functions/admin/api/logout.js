// POST /admin/api/logout: apaga o cookie de sessão.
import { sessionCookie } from "../../_lib/auth.js";
import { csrfOk, fail, json } from "../../_lib/http.js";
export async function onRequestPost({ request }) {
  if (!csrfOk(request)) return fail(403, "Pedido recusado.");
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookie("", 0) });
}
export const onRequest = () => fail(405, "Método não permitido.", { Allow: "POST" });
