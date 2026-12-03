#!/usr/bin/env node
// Adota um projeto na guilda.
//   node adopt.mjs --base <pasta da guilda> --nome <projeto> --pasta <pasta do projeto>
// Sem argumentos, pergunta. Cria base/projetos/<nome>/ (ficha e contexto) e, na pasta do
// projeto, README.md e AGENTS.md SOMENTE se não existirem. Não mexe no .gitignore nem em
// mais nada do projeto; missões e sessões ficam na guilda, nunca no repositório do projeto.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";

const AQUI = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = async (q, def = "") => ((await rl.question(`${q}${def ? ` [${def}]` : ""}: `)).trim() || def);

const base = resolve(flag("--base") ?? await ask("Pasta da base da guilda"));
const pasta = resolve(flag("--pasta") ?? await ask("Pasta do projeto (o repositório dele)"));
const nome = (flag("--nome") ?? await ask("Nome do projeto", basename(pasta))).replace(/[^\w.-]+/g, "-");
rl.close();
if (!existsSync(join(base, "AGENTS.md"))) throw new Error(`${base} não parece uma base da guilda (sem AGENTS.md)`);
if (!existsSync(pasta)) throw new Error(`Pasta do projeto não existe: ${pasta}`);

let remoto = "(sem remoto)";
try { remoto = execFileSync("git", ["-C", pasta, "remote", "get-url", "origin"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || remoto; } catch {}

const dest = join(base, "projetos", nome);
mkdirSync(dest, { recursive: true });
const grava = (f, t) => { if (existsSync(f)) { console.log(`já existe, mantido: ${f}`); return; } writeFileSync(f, t); console.log(`criado: ${f}`); };
grava(join(dest, "projeto.md"), `---\nnome: ${nome}\npasta: ${pasta}\nremoto: ${remoto}\n---\n\n# ${nome}\n\n- **Pasta local:** ${pasta}\n- **Repositório:** ${remoto}\n- **Como rodar/testar:** (preencher; o detalhe fica no README.md do projeto)\n\nMissões deste projeto: campo \`projeto: ${nome}\` na tarefa. Sessões: \`sessoes/<agente>/AAAA-MM-DD-${nome}-assunto.md\`.\n`);
grava(join(dest, "contexto.md"), `# Contexto — ${nome}\n\nDecisões, glossário e pontos de atenção deste projeto (só da guilda; não sobem no repositório dele).\n`);
for (const f of ["README.md", "AGENTS.md"]) {
  const t = readFileSync(join(AQUI, "modelos", "projeto", f), "utf8").replaceAll("NOME DO PROJETO", nome);
  grava(join(pasta, f), t);
}
console.log(`Projeto "${nome}" adotado. Revise e complete README.md/AGENTS.md antes de commitar no repositório do projeto.`);
