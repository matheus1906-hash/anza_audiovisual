// Arquivos enviados pelo painel ficam no KV: m:<id>:480|800|full (JPEG) e v:<nome> (vídeo do topo, MP4).
export const SIZES = ["480", "800", "full"];
export const photoKey = (id, size) => `m:${id}:${size}`;
export const videoKey = (name) => `v:${name}`;

const JPEG_MAX = { 480: 300 * 1024, 800: 700 * 1024, full: 2.5 * 1024 * 1024 };
export const jpegLimit = (size) => JPEG_MAX[size];

// Lê a largura e a altura direto do JPEG (marcador SOF). Devolve null se não for um JPEG inteiro e legível.
export function jpegSize(u8) {
  if (u8.length < 4 || u8[0] !== 0xff || u8[1] !== 0xd8 || u8[2] !== 0xff) return null;
  let i = 2;
  while (i + 9 < u8.length) {
    if (u8[i] !== 0xff) { i++; continue; }
    const m = u8[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    const len = (u8[i + 2] << 8) | u8[i + 3];
    if (len < 2) return null;
    if ((m >= 0xc0 && m <= 0xcf) && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      const h = (u8[i + 5] << 8) | u8[i + 6], w = (u8[i + 7] << 8) | u8[i + 8];
      return w && h ? { w, h } : null;
    }
    i += 2 + len;
  }
  return null;
}

// MP4/MOV: os bytes 4 a 8 são "ftyp".
export const isMp4 = (u8) => u8.length > 12 && u8[4] === 0x66 && u8[5] === 0x74 && u8[6] === 0x79 && u8[7] === 0x70;

export const randomId = (prefix, n = 10) => {
  const a = crypto.getRandomValues(new Uint8Array(n));
  return prefix + [...a].map((x) => "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]).join("");
};

export async function dropMedia(env, photoIds = [], heroName = null) {
  try {
    for (const id of photoIds) for (const s of SIZES) await env.ANZA_KV.delete(photoKey(id, s));
    if (heroName) await env.ANZA_KV.delete(videoKey(heroName));
  } catch (_) { /* limpeza é só higiene: não pode derrubar o salvamento */ }
}
