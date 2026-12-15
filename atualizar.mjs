import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hash } from "./versao.mjs";

const cwd = fileURLToPath(new URL(".", import.meta.url));
const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const args = process.argv.slice(2);
if (!args.includes("--base") || !args[args.indexOf("--base")+1]) throw Error("Informe --base <pasta>");
const base = resolve(args[args.indexOf("--base")+1]);
const dest = join(base, "AGENTS.md");
const meta = join(base, ".guilda-versao.json");
const anterior = existsSync(meta) ? JSON.parse(readFileSync(meta)) : {};
const atual = readFileSync(dest, "utf8");
if (git("status", "--porcelain") || git("branch", "--show-current") !== "main") throw Error("Use main limpa. Preserve as alterações locais antes de atualizar.");
git("fetch", "origin", "main");
const rev = git("rev-parse", "FETCH_HEAD");
if (git("rev-list", "--count", rev + "..HEAD") !== "0") throw Error("Há commits locais. Resolva antes de atualizar.");
console.log("Instalada", anterior.versao || "desconhecida", "Disponível", git("show", rev + ":VERSION"));
console.log(git("show", rev + ":CHANGELOG.md"), git("log", "--oneline", "HEAD.." + rev));
if (!args.includes("--aceitar")) {
  console.log("Para aplicar, repita com --aceitar.");
  process.exit(0);
}
const remoto = anterior.remoto || "(base privada local)";
const modelo = execFileSync("git", ["show", rev + ":template/AGENTS.md"], { cwd, encoding: "utf8" }).replace("__BASE_REMOTO__", remoto);
git("merge", "--ff-only", rev);
if (hash(atual) !== hash(modelo)) {
  if (anterior.hash === hash(atual)) {
    copyFileSync(dest, dest + ".bak-" + Date.now());
    writeFileSync(dest, modelo);
  } else {
    const novo = dest + ".novo";
    if (!existsSync(novo)) writeFileSync(novo, modelo, { flag: "wx" });
    if (hash(readFileSync(novo, "utf8")) !== hash(modelo)) throw Error("Revise o AGENTS.md.novo anterior antes de continuar.");
    console.log("Compare e integre as mudanças de", novo);
    spawnSync("git", ["diff", "--no-index", dest, novo], { stdio: "inherit" });
  }
}
execFileSync(process.execPath, [join(cwd, "install.mjs"), ...args, "--sem-ligar", "--sem-skills-extras"], { stdio: "inherit" });
