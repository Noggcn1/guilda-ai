#!/usr/bin/env node
// Skills recomendadas da guilda (baixadas dos repositórios oficiais, não copiadas nesta skill):
//   - skill-creator       (Anthropic, Apache 2.0)  criar e melhorar skills; usada no Laboratório
//   - codebase-to-course  (zarazhangrui)          transformar um código em curso interativo em HTML
//   - diagram-design      (cathrynlavery, MIT)    desenhar diagramas (arquitetura, fluxo, sequência...)
// Cada uma vai para <base>/skills/<nome>/ e ganha link em ~/.claude/skills e ~/.codex/skills.
// Idempotente: não sobrescreve skill que já existe.  node skills-extras.mjs --base <pasta da base>
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";

const i = process.argv.indexOf("--base");
const base = resolve(i >= 0 ? process.argv[i + 1] : join(homedir(), "Guilda AI"));
const EXTRAS = [
  { nome: "skill-creator", repo: "anthropics/skills", pasta: "skills/skill-creator" },
  { nome: "codebase-to-course", repo: "zarazhangrui/codebase-to-course", pasta: "." },
  { nome: "diagram-design", repo: "cathrynlavery/diagram-design", pasta: "skills/diagram-design" },
];

const tmp = mkdtempSync(join(tmpdir(), "guilda-skills-"));
try {
  for (const s of EXTRAS) {
    const destino = join(base, "skills", s.nome);
    if (!existsSync(destino)) {
      try {
        const clone = join(tmp, s.nome);
        execFileSync("git", ["clone", "-q", "--depth", "1", `https://github.com/${s.repo}.git`, clone], { stdio: "inherit" });
        mkdirSync(destino, { recursive: true });
        cpSync(join(clone, s.pasta), destino, { recursive: true, filter: (p) => !/[\\/]\.git([\\/]|$)/.test(p) });
        if (existsSync(join(clone, "LICENSE")) && !existsSync(join(destino, "LICENSE"))) cpSync(join(clone, "LICENSE"), join(destino, "LICENSE"));
        console.log(`Skill ${s.nome} instalada em ${destino}`);
      } catch (e) { console.log(`Não consegui baixar ${s.nome} (${String(e.message).split(/\r?\n/)[0]}). Precisa do git e de internet.`); continue; }
    }
    for (const ia of [".claude", ".codex"]) {
      const link = join(homedir(), ia, "skills", s.nome);
      if (existsSync(link)) continue;
      try { mkdirSync(join(homedir(), ia, "skills"), { recursive: true }); symlinkSync(destino, link, "junction"); console.log(`  ${ia}/skills/${s.nome} ligado`); }
      catch (e) { console.log(`  não liguei ${ia}/skills/${s.nome}: ${e.message}`); }
    }
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
