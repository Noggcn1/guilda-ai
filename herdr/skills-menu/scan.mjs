#!/usr/bin/env node
// Lista as skills instaladas nesta máquina (Claude, Codex e a pasta comum ~/.agents) e imprime JSON:
// [{ name, description, ai, origem, plugin, path, shared }]
//   ai: "claude" | "codex" | "agents"      origem: "pessoal" | "sincronizada" | "plugin"
//   shared: o mesmo nome existe em mais de uma IA (ou na pasta comum)
// Só lê o cabeçalho (name/description) de cada SKILL.md; não executa nada.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const HOME = homedir();
const found = [];

function frontmatter(path) {
  let text = "";
  try { text = readFileSync(path, "utf8").slice(0, 6000); } catch { return null; }
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const out = {};
  const lines = m[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const k = lines[i].match(/^([A-Za-z_-]+):\s*(.*)$/);
    if (!k) continue;
    let v = k[2].trim();
    if (v === ">" || v === "|" || v === ">-" || v === "|-") {
      const parts = [];
      while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) parts.push(lines[++i].trim());
      v = parts.join(" ");
    }
    out[k[1]] = v.replace(/^["']|["']$/g, "");
  }
  return out;
}

function dirs(path) {
  try { return readdirSync(path, { withFileTypes: true }).filter((d) => d.isDirectory() || d.isSymbolicLink()).map((d) => d.name); } catch { return []; }
}

// Cada subpasta com SKILL.md é uma skill.
function skillsIn(root, meta) {
  for (const d of dirs(root)) {
    if (d.startsWith(".")) continue;
    const file = join(root, d, "SKILL.md");
    try { if (!statSync(file).isFile()) continue; } catch { continue; }
    const fm = frontmatter(file) ?? {};
    found.push({ name: fm.name || d, description: (fm.description || "").replace(/\s+/g, " ").trim(), path: file, ...meta });
  }
}

// Plugins instalados: <raiz>/<marketplace>/<plugin>/<versão>/skills/<skill>/SKILL.md
function pluginSkills(root, ai) {
  for (const market of dirs(root)) for (const plugin of dirs(join(root, market))) {
    const versions = dirs(join(root, market, plugin)).sort();
    for (const v of versions.slice(-1)) skillsIn(join(root, market, plugin, v, "skills"), { ai, origem: "plugin", plugin });
  }
}

// Claude
skillsIn(join(HOME, ".claude", "skills"), { ai: "claude", origem: "pessoal" });
for (const bucket of dirs(join(HOME, ".claude", "skills", "synced"))) skillsIn(join(HOME, ".claude", "skills", "synced", bucket), { ai: "claude", origem: "sincronizada" });
pluginSkills(join(HOME, ".claude", "plugins", "cache"), "claude");
// Codex
skillsIn(join(HOME, ".codex", "skills"), { ai: "codex", origem: "pessoal" });
pluginSkills(join(HOME, ".codex", "plugins", "cache"), "codex");
// Pasta comum entre IAs
skillsIn(join(HOME, ".agents", "skills"), { ai: "agents", origem: "pessoal" });

const ais = new Map();
for (const s of found) { if (!ais.has(s.name)) ais.set(s.name, new Set()); ais.get(s.name).add(s.ai); }
const out = found.map((s) => ({ plugin: "", ...s, shared: ais.get(s.name).size > 1 || s.ai === "agents" }));
out.sort((a, b) => a.name.localeCompare(b.name));
process.stdout.write(JSON.stringify(out));
