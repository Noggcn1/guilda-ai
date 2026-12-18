#!/usr/bin/env node
// Liga o Claude e o Codex à guilda em QUALQUER pasta (projetos, worktrees), não só na base.
//   node ligar.mjs --base <pasta da base>
// Acrescenta uma linha curta (não o AGENTS.md inteiro, para não gastar tokens em todo projeto)
// nas instruções globais de cada IA e libera a base para o Claude gravar a partir de outra pasta.
// Idempotente (usa uma marca) e faz backup de cada arquivo que altera. O install.mjs chama este
// script; para pular, use `install.mjs --sem-ligar`.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

const args = process.argv.slice(2);
const i = args.indexOf("--base");
if (i < 0 || !args[i + 1]) { console.error("Uso: node ligar.mjs --base <pasta da base>"); process.exit(1); }
const base = resolve(args[i + 1]);
const baseFwd = base.replaceAll("\\", "/");
const MARCA = "guilda-ai:ligar";
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const regra = `Antes de trabalhar numa tarefa ou num projeto registrado na guilda (inclusive em worktrees), leia e siga \`${baseFwd}/AGENTS.md\`: lá estão o quadro de tarefas, onde registrar o andamento e os resumos de sessão. Fora disso, não precisa abrir.`;

function backup(arq) { if (existsSync(arq)) copyFileSync(arq, `${arq}.bak-${stamp}`); }

function acrescentar(arq, bloco) {
  const atual = existsSync(arq) ? readFileSync(arq, "utf8") : "";
  if (atual.includes(MARCA)) return false;
  backup(arq);
  mkdirSync(dirname(arq), { recursive: true });
  writeFileSync(arq, (atual.trim() ? atual.trimEnd() + "\n\n" : "") + bloco);
  return true;
}

// Claude Code: instrução global curta.
const claudeMd = join(homedir(), ".claude", "CLAUDE.md");
console.log(acrescentar(claudeMd, `<!-- ${MARCA} -->\n# Guilda AI\n${regra}\n`) ? `Claude: regra acrescentada em ${claudeMd}` : "Claude: regra já estava lá");

// Claude Code: deixa ler e gravar na base a partir de outra pasta.
const cfg = join(homedir(), ".claude", "settings.json");
try {
  const j = existsSync(cfg) ? JSON.parse(readFileSync(cfg, "utf8")) : {};
  j.permissions ??= {};
  const dirs = (j.permissions.additionalDirectories ??= []);
  if (!dirs.includes(baseFwd)) {
    dirs.push(baseFwd);
    backup(cfg);
    mkdirSync(dirname(cfg), { recursive: true });
    writeFileSync(cfg, JSON.stringify(j, null, 2) + "\n");
    console.log(`Claude: base liberada em permissions.additionalDirectories (${cfg})`);
  } else console.log("Claude: base já liberada");
  // O Claude Code apaga sessões com mais de 30 dias por padrão; some a fonte de resumos e auditorias.
  if (j.cleanupPeriodDays === undefined) {
    j.cleanupPeriodDays = 365;
    backup(cfg);
    writeFileSync(cfg, JSON.stringify(j, null, 2) + String.fromCharCode(10));
    console.log("Claude: cleanupPeriodDays = 365 (sessões guardadas por 1 ano)");
  }
} catch (e) {
  console.log(`Claude: acrescente "${baseFwd}" em permissions.additionalDirectories de ${cfg} (${e.message}).`);
}

// Codex: instrução global curta.
const codexMd = join(homedir(), ".codex", "AGENTS.md");
console.log(acrescentar(codexMd, `<!-- ${MARCA} -->\n# Guilda AI\n${regra}\n`) ? `Codex: regra acrescentada em ${codexMd}` : "Codex: regra já estava lá");

// Codex: a liberação de pasta extra (writable_roots) não funciona no sandbox "elevated" do Windows,
// então só avisamos. Fora da base, o Codex lê as regras mas pode não conseguir gravar a tarefa.
console.log(`Codex: para gravar tarefas a partir de outra pasta, abra o Codex na base (${base}) ou use \`codex --add-dir "${base}"\` (pode não funcionar no Windows com sandbox elevated).`);
