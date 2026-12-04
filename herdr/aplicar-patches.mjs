#!/usr/bin/env node
// Aplica as personalizações da guilda nos mods do layout Traveler do HERDR (herdr-traveler, Apache 2.0):
//   traveler-agents (cartão do herói), traveler-tabs (retratos na barra de abas acompanham o personagem do
//   agente) e traveler-spaces (imagem do espaço menor, como um boneco, e trocável com um clique).
// Precisa do git no PATH (só usa `git apply`, que funciona fora de repositório). Idempotente: o que já está
// aplicado é pulado; se o mod do HERDR mudou e o patch não encaixa, nada é alterado e o motivo é mostrado.
//   node aplicar-patches.mjs [<pasta do herdr-app>]
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const home = process.argv[2] ?? join(homedir(), ".config", "herdr-app");
const MODS = [
  { mod: "traveler-agents", patch: "traveler-agents/traveler-agents.patch", copiar: ["statusline.mjs", "codex-limits.mjs"] },
  { mod: "traveler-tabs", patch: "traveler-tabs/traveler-tabs.patch", copiar: [] },
  { mod: "traveler-spaces", patch: "traveler-spaces/traveler-spaces.patch", copiar: [] },
];
const git = (cwd, args) => execFileSync("git", args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
const ok = (cwd, args) => { try { git(cwd, args); return true; } catch { return false; } };

for (const { mod, patch, copiar } of MODS) {
  const dir = join(home, "mods", mod);
  const arquivo = join(AQUI, patch);
  if (!existsSync(dir)) { console.log(`${mod}: mod não encontrado em ${dir}; pulei.`); continue; }
  for (const f of copiar) copyFileSync(join(AQUI, mod, f), join(dir, f)); // scripts de apoio (não são patch)
  if (ok(dir, ["apply", "--reverse", "--check", "-p1", arquivo])) { console.log(`${mod}: patch já aplicado.`); continue; }
  if (!ok(dir, ["apply", "--check", "-p1", arquivo])) {
    console.log(`${mod}: o patch não encaixa neste mod (o HERDR/Traveler pode ter mudado ou o mod já foi editado); nada alterado.`);
    continue;
  }
  const bak = join(home, "backups-guilda"); mkdirSync(bak, { recursive: true });
  copyFileSync(join(dir, "main.js"), join(bak, `${mod}-main.js.bak-${Date.now()}`));
  git(dir, ["apply", "-p1", arquivo]);
  console.log(`${mod}: patch aplicado (reinicie o HERDR).`);
}
