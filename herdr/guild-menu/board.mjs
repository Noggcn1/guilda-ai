#!/usr/bin/env node
// Quadro da guilda: tarefas em Markdown dentro de <GUILDA_DIR>/tarefas/<status>/.
//   node board.mjs list                 -> JSON com as tarefas por status
//   node board.mjs add <titulo> [tipo] [projeto]  -> cria em pendentes (tipo: task | estudo | analise | correcao | melhoria)
//   node board.mjs move <arquivo> <status>
// O status é a pasta; mudar de status é mover o arquivo (regras em AGENTS.md da guilda).
import { readdirSync, readFileSync, writeFileSync, renameSync, existsSync, mkdirSync, statSync } from "node:fs";
import { join, basename } from "node:path";

const ROOT = process.env.GUILDA_DIR || "__GUILDA_DIR__";
const STATUS = ["pendentes", "em-andamento", "concluidas"];
const TYPES = ["task", "estudo", "analise", "correcao", "melhoria"];
const today = () => new Date().toISOString().slice(0, 10);
const dir = (s) => join(ROOT, "tarefas", s);

function front(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const out = {};
  if (m) for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

function setFront(text, changes) {
  return text.replace(/^---\r?\n([\s\S]*?)\r?\n---/, (all, body) => {
    const lines = body.split(/\r?\n/);
    for (const [k, v] of Object.entries(changes)) {
      const i = lines.findIndex((l) => l.startsWith(`${k}:`));
      if (i >= 0) lines[i] = `${k}: ${v}`; else lines.push(`${k}: ${v}`);
    }
    return `---\n${lines.join("\n")}\n---`;
  });
}

function list() {
  const out = {};
  for (const s of STATUS) {
    let files = [];
    try { files = readdirSync(dir(s)).filter((f) => f.endsWith(".md")); } catch {}
    out[s] = files.map((f) => {
      const path = join(dir(s), f);
      const fm = front(readFileSync(path, "utf8"));
      return {
        file: f, path, status: s,
        titulo: fm.titulo || f.replace(/\.md$/, ""),
        agente: fm.agente || "", projeto: fm.projeto || "", tipo: fm.tipo || "task",
        atualizada: fm.atualizada || fm.criada || "", mtime: statSync(path).mtimeMs,
      };
    }).sort((a, b) => b.mtime - a.mtime);
  }
  let projetos = [];
  try { projetos = readdirSync(join(ROOT, "projetos"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort(); } catch {}
  return { root: ROOT, projetos, ...out };
}

function slug(t) {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").slice(0, 50).replace(/^-+|-+$/g, "") || "tarefa";
}

function add(titulo, tipo, projeto) {
  const proj = (projeto ?? "").trim();
  if (proj && !existsSync(join(ROOT, "projetos", basename(proj)))) throw new Error("projeto não adotado (rode adopt.mjs)");
  const t = (titulo ?? "").replace(/[\r\n]+/g, " ").trim();
  if (!t) throw new Error("título vazio");
  const kind = TYPES.includes(tipo) ? tipo : "task";
  mkdirSync(dir("pendentes"), { recursive: true });
  let name = `${today()}-${slug(t)}.md`, n = 2;
  while (STATUS.some((s) => existsSync(join(dir(s), name)))) name = `${today()}-${slug(t)}-${n++}.md`;
  const body = `---\ntitulo: ${t}\nagente: \nprojeto: ${proj}\ntipo: ${kind}\ncriada: ${today()}\natualizada: ${today()}\n---\n\n## Objetivo\n${t}\n\n## Contexto\n\n## Critérios de pronto\n- [ ] \n\n## Andamento\n\n## Resultado\n`;
  writeFileSync(join(dir("pendentes"), name), body, { flag: "wx" });
  return { file: name };
}

function move(file, to) {
  if (!STATUS.includes(to)) throw new Error("status inválido");
  if (basename(file) !== file || !file.endsWith(".md")) throw new Error("arquivo inválido");
  const from = STATUS.find((s) => existsSync(join(dir(s), file)));
  if (!from) throw new Error("tarefa não encontrada");
  if (from === to) return { file, status: to };
  const src = join(dir(from), file), dst = join(dir(to), file);
  if (existsSync(dst)) throw new Error("já existe no destino");
  mkdirSync(dir(to), { recursive: true });
  writeFileSync(src, setFront(readFileSync(src, "utf8"), { atualizada: today() }));
  renameSync(src, dst);
  return { file, status: to, from };
}

try {
  const [cmd, a, b, c] = process.argv.slice(2);
  const result = cmd === "add" ? add(a, b, c) : cmd === "move" ? move(a, b) : list();
  process.stdout.write(JSON.stringify({ ok: true, ...result }));
} catch (e) {
  process.stdout.write(JSON.stringify({ ok: false, error: String(e.message ?? e) }));
  process.exitCode = 1;
}
