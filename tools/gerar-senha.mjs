#!/usr/bin/env node
// Gera o que vai nas variáveis do Cloudflare para o login por usuário e senha. A senha NÃO fica salva em nenhum arquivo.
//   node tools/gerar-senha.mjs --segredo            -> cria um SESSION_SECRET aleatório
//   node tools/gerar-senha.mjs <usuario> <owner|dev> -> pergunta a senha (não aparece na tela) e imprime a linha do usuário
//   SENHA='...' node tools/gerar-senha.mjs <usuario> <owner|dev>   (para scripts)
// Depois junte as linhas dos usuários dentro de { ... } e cole em ADMIN_USERS (tipo Secret).
import { createInterface } from "node:readline";
import { makeHash } from "../functions/_lib/auth.js";

const [a, b] = process.argv.slice(2);
if (a === "--segredo") { console.log(Buffer.from(crypto.getRandomValues(new Uint8Array(48))).toString("base64url")); process.exit(0); }
if (!a || !/^[a-z0-9._-]{2,40}$/.test(a) || !["owner", "dev"].includes(b)) { console.error("Uso: node tools/gerar-senha.mjs <usuario em minúsculas> <owner|dev>   ou   --segredo"); process.exit(1); }

function ask() {
  if (process.env.SENHA) return Promise.resolve(process.env.SENHA);
  return new Promise((res) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => { if (s.includes("Senha")) process.stdout.write(s); };
    rl.question("Senha: ", (v) => { rl.close(); process.stdout.write("\n"); res(v); });
  });
}
const pw = await ask();
if (pw.length < 12 && !process.env.PERMITIR_FRACA) { console.error("Senha curta demais: use 12 ou mais caracteres (uma frase longa é melhor e mais fácil de lembrar)."); process.exit(1); }
if (/^(.)\1+$/.test(pw) || /^(123|senha|password|admin|anza)/i.test(pw)) { console.error("Senha previsível demais. Evite sequências, \"senha\" e o nome do site."); process.exit(1); }
console.log(JSON.stringify({ [a]: { role: b, hash: await makeHash(pw) } }).slice(1, -1));
