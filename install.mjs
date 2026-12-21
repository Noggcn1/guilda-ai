#!/usr/bin/env node
// Instala a Guilda AI numa máquina nova.
//   node install.mjs [--base <pasta>] [--herdr <pasta do herdr-app>] [--sem-herdr] [--instalar-herdr] [--sem-ligar] [--sem-skills-extras]
// Sem argumentos, PERGUNTA onde ficará a base (a pasta com tarefas, regras e contexto).
// Nunca sobrescreve arquivos existentes na base.
import { registrar } from "./versao.mjs";
import { consentir, configurado } from "./herdr/guild-menu/jev.mjs";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";

const AQUI = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const rl = createInterface({ input: process.stdin, output: process.stdout });
// O HERDR aberto daqui herdaria as variáveis da sessão da IA (CLAUDE_CODE_*, CODEX_*): o Claude dentro dele
// acharia que é uma sessão filha (sem transcrição, sem aparecer como agente). Abre com o ambiente limpo.
const envLimpo = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDECODE|CLAUDE_CODE_|CLAUDE_AGENT_SDK|CODEX_)/i.test(k)));
const ask = async (q, def) => ((await rl.question(`${q} [${def}]: `)).trim() || def);

const base = resolve(flag("--base") ?? await ask("Onde ficará a base da guilda (tarefas, regras, contexto)?", join(homedir(), "Guilda AI")));
const semHerdr = args.includes("--sem-herdr");
let herdr = null;
if (!semHerdr) {
  const padrao = join(homedir(), ".config", "herdr-app");
  // Sem o HERDR na máquina, oferece instalar o app oficial (baixa e executa o instalador de releases.herdr.dev).
  const temLayout = (d) => existsSync(join(d, "mods", "traveler-tabs"));
  if (!flag("--herdr") && !existsSync(padrao)) {
    const win = process.platform === "win32";
    const cmd = win ? "irm https://releases.herdr.dev/app/install.ps1 | iex" : "curl -fsSL https://releases.herdr.dev/app/install.sh | sh";
    const r = args.includes("--instalar-herdr") ? "s" : (await ask(`HERDR não encontrado. Instalar agora? Executa: ${cmd}  (s/n)`, "s")).toLowerCase();
    if (r.startsWith("s")) {
      try {
        if (win) execFileSync("powershell", ["-NoProfile", "-Command", cmd], { stdio: "inherit" });
        else execFileSync("sh", ["-c", cmd], { stdio: "inherit" });
        console.log("HERDR instalado. Abrindo para ele criar a pasta de configuração e o layout traveler...");
        try {
          const exe = win ? join(process.env.LOCALAPPDATA ?? "", "Programs", "herdr-app", "herdr-app.exe") : "herdr-app";
          spawn(exe, [], { detached: true, stdio: "ignore", env: envLimpo() }).on("error", () => {}).unref();
        } catch {}
        for (let i = 0; i < 45 && !temLayout(padrao); i++) await new Promise((ok) => setTimeout(ok, 1000));
      } catch (e) { console.log(`Não consegui instalar o HERDR automaticamente (${e.message}). Instale por https://github.com/herdrdev/herdr-app e rode este instalador de novo.`); }
    }
  }
  herdr = resolve(flag("--herdr") ?? await ask("Pasta do HERDR (herdr-app); vazio para pular o painel visual", existsSync(padrao) ? padrao : ""));
  if (herdr === resolve("")) herdr = null;
  else if (!temLayout(herdr)) console.log("Aviso: o layout traveler ainda não existe (o HERDR cria ao abrir pela primeira vez). Abra o HERDR uma vez e rode este instalador de novo; ele é idempotente e acrescenta o Grimório e o Laboratório.");
}
let resposta = flag("--jev");
if (!configurado() && !resposta && process.stdin.isTTY && !args.includes("--aceitar"))
  resposta = await ask("Permitir ao Jev enviar ao OpenRouter título, objetivo, contexto, critérios ou próximo passo, foco e dados das skills? Veja docs/manual-jev-openrouter.md (sim/nao)", "nao");
if (resposta) consentir(resposta);
rl.close();

// 1) Base: copia o modelo sem sobrescrever nada.
mkdirSync(base, { recursive: true });
function copiar(de, para) {
  mkdirSync(para, { recursive: true });
  for (const e of readdirSync(de, { withFileTypes: true })) {
    const a = join(de, e.name), b = join(para, e.name);
    if (e.isDirectory()) copiar(a, b);
    else if (!existsSync(b)) writeFileSync(b, readFileSync(a)); // nunca sobrescreve
  }
}
const novo = !existsSync(join(base, "AGENTS.md"));
const meta = join(base, ".guilda-versao.json");
const remoto = flag("--base-remoto") || (existsSync(meta) && JSON.parse(readFileSync(meta)).remoto) || "(base privada local)";
if (!/^(https:\/\/[\w.-]+\/[\w./-]+|git@[\w.-]+:[\w./-]+|\(base privada local\))$/.test(remoto)) throw Error("Use um remoto sem credenciais");
copiar(join(AQUI, "template"), base);
registrar(base, AQUI, remoto, novo);
console.log(`Base pronta em: ${base}`);
// Se a base já é um repositório Git: trava de segredo no commit e caminhos longos do Windows.
if (existsSync(join(base, ".git"))) {
  try {
    execFileSync("git", ["-C", base, "config", "core.hooksPath", ".githooks"]);
    if (process.platform === "win32") execFileSync("git", ["-C", base, "config", "core.longpaths", "true"]);
    console.log("Git da base: hook de pre-commit contra segredos ativado (.githooks).");
  } catch (e) { console.log(`Não consegui configurar o Git da base (${String(e.message).split(String.fromCharCode(10))[0]}). Rode: git config core.hooksPath .githooks`); }
} else console.log("A base ainda não é um repositório Git. Depois de `git init`, rode: git config core.hooksPath .githooks");

// 2) Painel do HERDR: copia o mod trocando os marcadores pelo caminho da base.
if (herdr) {
  const esc = (s) => JSON.stringify(s).slice(1, -1); // vale dentro de "..." em JS
  // Mods: guild-menu (Salão da Guilda) e skills-menu (Grimório de Skills).
  for (const mod of ["guild-menu", "skills-menu", "lab-menu", "forja-menu", "model-guide", "mission-log"]) {
    const destino = join(herdr, "mods", mod);
    mkdirSync(destino, { recursive: true });
    // Copia também subpastas (por exemplo art/, com as peças do fundo do salão).
    const copiar = (de, para) => {
      mkdirSync(para, { recursive: true });
      // mod.json antes de tudo: pasta de mod nova sem mod.json o HERDR encaixa sozinho no layout aberto.
      const itens = readdirSync(de, { withFileTypes: true })
        .sort((a, b) => (b.name === "mod.json") - (a.name === "mod.json"));
      for (const e of itens) {
        if (e.isDirectory()) { copiar(join(de, e.name), join(para, e.name)); continue; }
        let t = readFileSync(join(de, e.name), "utf8");
        t = t.replaceAll("__GUILDA_DIR__", esc(base)).replaceAll("__CLOUD_CWD__", esc(base)).replaceAll("__SKILL_DIR__", esc(AQUI.replaceAll("\\", "/")));
        writeFileSync(join(para, e.name), t);
      }
    };
    copiar(join(AQUI, "herdr", mod), destino);
    console.log(`Painel ${mod} instalado em: ${destino} (reinicie o HERDR)`);
  }
  // Confere o caminho da base gravado nos mods: um marcador sem substituir ou uma barra perdida faz o Salão
  // ler uma pasta que não existe e mostrar o quadro vazio.
  const problemas = [];
  for (const [mod, arq, re] of [["guild-menu", "main.js", /const GUILDA = ("(?:[^"\\]|\\.)*");/], ["guild-menu", "board.mjs", /GUILDA_DIR \|\| ("(?:[^"\\]|\\.)*");/]]) {
    const f = join(herdr, "mods", mod, arq);
    if (!existsSync(f)) continue;
    const t = readFileSync(f, "utf8");
    if (t.includes("__GUILDA_DIR__") || t.includes("__CLOUD_CWD__")) { problemas.push(`${mod}/${arq}: marcador do caminho da base sem substituir`); continue; }
    const m = t.match(re);
    let gravado = null;
    try { gravado = m ? JSON.parse(m[1]) : null; } catch {}
    if (!gravado || resolve(gravado) !== resolve(base) || !existsSync(join(gravado, "tarefas"))) problemas.push(`${mod}/${arq}: caminho gravado (${gravado ?? "não encontrado"}) não é a base ${base}`);
  }
  if (problemas.length) {
    console.log(["ATENÇÃO: o Salão da Guilda pode abrir vazio:", ...problemas].join("\n  - "));
    process.exitCode = 1;
  } else console.log("Caminho da base conferido nos mods do Salão.");
  // Registra Grimório e Laboratório no layout e na barra de abas (idempotente).
  execFileSync(process.execPath, [join(AQUI, "herdr", "register-panels.mjs"), herdr], { stdio: "inherit" });
  // Personalizações do layout Traveler (cartão do herói, retratos nas abas, imagem do espaço): patches idempotentes.
  try { execFileSync(process.execPath, [join(AQUI, "herdr", "aplicar-patches.mjs"), herdr], { stdio: "inherit" }); }
  catch (e) { console.log(`Patches do Traveler não aplicados (${String(e.message).split(/\r?\n/)[0]}). Precisa do git no PATH; rode depois: node herdr/aplicar-patches.mjs`); }
}
// Skills recomendadas (skill-creator, codebase-to-course, diagram-design): baixadas dos repositórios oficiais.
if (!args.includes("--sem-skills-extras")) {
  try { execFileSync(process.execPath, [join(AQUI, "skills-extras.mjs"), "--base", base], { stdio: "inherit" }); }
  catch (e) { console.log(`Skills recomendadas não instaladas (${String(e.message).split(/\r?\n/)[0]}). Rode depois: node skills-extras.mjs --base "${base}"`); }
}
// 3) Liga o Claude e o Codex à guilda em qualquer pasta (linha curta nas instruções globais).
if (!args.includes("--sem-ligar")) execFileSync(process.execPath, [join(AQUI, "ligar.mjs"), "--base", base], { stdio: "inherit" });
console.log("Pronto. Abra o terminal na pasta da base e inicie `claude` ou `codex`.");
