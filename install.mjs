#!/usr/bin/env node
// Instala a Guilda AI numa máquina nova.
//   node install.mjs [--base <pasta>] [--herdr <pasta do herdr-app>] [--sem-herdr]
// Sem argumentos, PERGUNTA onde ficará a base (a pasta com tarefas, regras e contexto).
// Nunca sobrescreve arquivos existentes na base.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";

const AQUI = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = async (q, def) => ((await rl.question(`${q} [${def}]: `)).trim() || def);

const base = resolve(flag("--base") ?? await ask("Onde ficará a base da guilda (tarefas, regras, contexto)?", join(homedir(), "Guilda AI")));
const semHerdr = args.includes("--sem-herdr");
let herdr = null;
if (!semHerdr) {
  const padrao = join(homedir(), ".config", "herdr-app");
  herdr = resolve(flag("--herdr") ?? await ask("Pasta do HERDR (herdr-app); vazio para pular o painel visual", existsSync(padrao) ? padrao : ""));
  if (herdr === resolve("")) herdr = null;
}
rl.close();

// 1) Base: copia o modelo sem sobrescrever nada.
mkdirSync(base, { recursive: true });
cpSync(join(AQUI, "template"), base, { recursive: true, force: false, errorOnExist: false });
console.log(`Base pronta em: ${base}`);

// 2) Painel do HERDR: copia o mod trocando os marcadores pelo caminho da base.
if (herdr) {
  const destino = join(herdr, "mods", "guild-menu");
  mkdirSync(destino, { recursive: true });
  for (const f of readdirSync(join(AQUI, "herdr", "guild-menu"))) {
    const alvo = join(destino, f === "cloud.example.json" ? "cloud.json" : f);
    if (f === "cloud.example.json" && existsSync(alvo)) continue; // preserva os seus projetos
    let t = readFileSync(join(AQUI, "herdr", "guild-menu", f), "utf8");
    const esc = (s) => JSON.stringify(s).slice(1, -1); // vale dentro de "..." em JS
    t = t.replaceAll("__GUILDA_DIR__", esc(base)).replaceAll("__CLOUD_CWD__", esc(base));
    writeFileSync(alvo, t);
  }
  console.log(`Painel Administração instalado em: ${destino} (reinicie o HERDR)`);
}
console.log("Pronto. Abra o terminal na pasta da base e inicie `claude` ou `codex`.");
