#!/usr/bin/env node
// Laboratório do Alquimista: rascunhos de skills e plugins em <GUILDA_DIR>/laboratorio/rascunhos/.
//   node lab.mjs list
//   node lab.mjs add <nome|""> <skill|plugin> <claude|codex|ambas> <ideia|"">
//   node lab.mjs set <arquivo> status <ritual|gerada>
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

const ROOT = process.env.GUILDA_DIR || "__GUILDA_DIR__";
const LAB = join(ROOT, "laboratorio");
const DIR = join(LAB, "rascunhos");
const today = () => new Date().toISOString().slice(0, 10);

function front(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const out = {};
  if (m) for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

function saida(nome, tipo) {
  const p = tipo === "plugin" ? join(ROOT, "plugins", nome) : join(ROOT, "skills", nome, "SKILL.md");
  return existsSync(p) ? p : "";
}

function list() {
  let files = [];
  try { files = readdirSync(DIR).filter((f) => f.endsWith(".md")); } catch {}
  const rascunhos = files.map((f) => {
    const path = join(DIR, f);
    const fm = front(readFileSync(path, "utf8"));
    const nome = fm.nome || f.replace(/\.md$/, "");
    const tipo = fm.tipo === "plugin" ? "plugin" : "skill";
    const out = saida(nome, tipo);
    return { file: f, path, nome, tipo, ias: fm.ias || "ambas", status: fm.status === "gerada" || out ? "gerada" : "ritual", saida: out, atualizada: fm.atualizada || fm.criada || "", mtime: statSync(path).mtimeMs };
  }).sort((a, b) => b.mtime - a.mtime);
  const guias = {};
  for (const g of ["README", "guia-skill", "guia-plugin", "roteiro-ritual"]) guias[g] = join(LAB, `${g}.md`);
  return { root: ROOT, lab: LAB, rascunhos, guias, guiasOk: existsSync(guias["guia-skill"]) };
}

function slug(t) {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-+|-+$/g, "");
}

function add(nome, tipo, ias, ideia) {
  if (!["skill", "plugin"].includes(tipo)) throw new Error("tipo inválido");
  // Sem nome: a IA pergunta no início do ritual e troca o "nome:" do rascunho.
  const n = slug(nome ?? "") || (tipo === "plugin" ? "novo-plugin" : "nova-skill");
  const alvo = ["claude", "codex", "ambas"].includes(ias) ? ias : "ambas";
  const idea = String(ideia ?? "").replace(/\r?\n+/g, " ").trim();
  mkdirSync(DIR, { recursive: true });
  let name = `${today()}-${n}.md`, k = 2;
  while (existsSync(join(DIR, name))) name = `${today()}-${n}-${k++}.md`;
  const body = `---\nnome: ${n}\ntipo: ${tipo}\nias: ${alvo}\nstatus: ritual\ncriada: ${today()}\natualizada: ${today()}\n---\n\n## Ideia\n${idea || "(a pessoa ainda vai explicar na conversa)"}\n\n## Perguntas e respostas\n\n## Versão atual\n\n## Melhorias propostas\n\n## Resultado\n`;
  writeFileSync(join(DIR, name), body, { flag: "wx" });
  return { file: name, nome: n };
}

function set(file, campo, valor) {
  if (basename(file) !== file || !file.endsWith(".md")) throw new Error("arquivo inválido");
  if (campo !== "status" || !["ritual", "gerada"].includes(valor)) throw new Error("só status ritual|gerada");
  const path = join(DIR, file);
  if (!existsSync(path)) throw new Error("rascunho não encontrado");
  const t = readFileSync(path, "utf8").replace(/^status:.*$/m, `status: ${valor}`).replace(/^atualizada:.*$/m, `atualizada: ${today()}`);
  writeFileSync(path, t);
  return { file, status: valor };
}

try {
  const [cmd, a, b, c, d] = process.argv.slice(2);
  const result = cmd === "add" ? add(a, b, c, d) : cmd === "set" ? set(a, b, c) : list();
  process.stdout.write(JSON.stringify({ ok: true, ...result }));
} catch (e) {
  process.stdout.write(JSON.stringify({ ok: false, error: String(e.message ?? e) }));
  process.exitCode = 1;
}
