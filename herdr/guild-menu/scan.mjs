#!/usr/bin/env node
// Lê os projetos e sessões do Claude Code em ~/.claude/projects e imprime JSON:
// [{ folder, name, updated, sessions: [{ id, title, updated }] }], mais recente primeiro.
// Só lê títulos, pasta de trabalho e datas. Guarda um cache por arquivo (tamanho + data)
// para não reler sessões que não mudaram.
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, basename } from "node:path";

const ROOT = join(homedir(), ".claude", "projects");
const CACHE_DIR = join(homedir(), ".config", "herdr-app", "data", "guild-menu");
const CACHE = join(CACHE_DIR, "scan-cache.json");

let cache = {};
try { cache = JSON.parse(readFileSync(CACHE, "utf8")); } catch {}
const nextCache = {};

const clean = (s, max) => {
  if (typeof s !== "string") return null;
  const t = s.replace(/\s+/g, " ").trim();
  return t ? [...t].slice(0, max).join("") : null;
};

function firstText(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) for (const c of content) if (c?.type === "text" && typeof c.text === "string") return c.text;
  return null;
}

function readSession(path) {
  let cwd = null, custom = null, ai = null, first = null;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (!line) continue;
    if (!line.includes('"cwd"') && !line.includes("title") && !(first === null && line.includes('"type":"user"'))) continue;
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    if (!cwd && typeof o.cwd === "string") cwd = o.cwd;
    if (o.type === "custom-title" && o.customTitle) custom = o.customTitle;
    if (o.type === "ai-title" && o.aiTitle) ai = o.aiTitle;
    if (first === null && o.type === "user") {
      let raw = firstText(o.message?.content) ?? "";
      if (o.isMeta && !raw.startsWith("<relay")) continue;
      // Sessão aberta por outra sessão (coordenador): a tarefa vem dentro de <note>.
      const note = raw.match(/<note>\s*([\s\S]*?)<\/note>/);
      if (raw.startsWith("<relay") && note) raw = note[1];
      // Sem as imagens/arquivos colados (@"caminho") e sem mensagens de sistema (<...>).
      const t = raw.replace(/@"[^"]*"|@\S+/g, " ").trim();
      if (t && !t.startsWith("<")) first = t;
    }
  }
  return { cwd, title: clean(custom ?? ai ?? first, 80) };
}

const projects = new Map();
let dirs = [];
try { dirs = readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch {}
for (const d of dirs) {
  if (d.name.includes("scratch-workspaces")) continue;
  const dir = join(ROOT, d.name);
  let files = [];
  try { files = readdirSync(dir).filter((f) => f.endsWith(".jsonl")); } catch { continue; }
  for (const f of files) {
    const path = join(dir, f);
    let st;
    try { st = statSync(path); } catch { continue; }
    const stamp = `${st.size}:${st.mtimeMs}`;
    let info = cache[path]?.stamp === stamp ? cache[path].info : null;
    if (!info) { try { info = readSession(path); } catch { continue; } }
    nextCache[path] = { stamp, info };
    if (!info.cwd) continue;
    const key = info.cwd.toLowerCase();
    if (!projects.has(key)) projects.set(key, { folder: info.cwd, name: basename(info.cwd) || info.cwd, updated: 0, sessions: [] });
    const p = projects.get(key);
    const updated = Math.floor(st.mtimeMs);
    p.sessions.push({ id: f.slice(0, -6), title: info.title ?? "(sem título)", updated });
    p.updated = Math.max(p.updated, updated);
  }
}

try { mkdirSync(CACHE_DIR, { recursive: true }); writeFileSync(CACHE, JSON.stringify(nextCache)); } catch {}
const out = [...projects.values()].sort((a, b) => b.updated - a.updated);
for (const p of out) p.sessions.sort((a, b) => b.updated - a.updated);
process.stdout.write(JSON.stringify(out));
