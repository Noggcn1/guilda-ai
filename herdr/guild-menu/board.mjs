#!/usr/bin/env node
// Quadro da guilda: tarefas em Markdown dentro de <GUILDA_DIR>/tarefas/<status>/.
//   node board.mjs list                 -> JSON com as tarefas por status
//   node board.mjs add <titulo> [tipo] [projeto] [dificuldade] [forma] [para]  -> cria em pendentes (tipo: task | estudo | analise | correcao | melhoria)
//   node board.mjs move <arquivo> <status>
//   node board.mjs docs                 -> JSON com os documentos de documentos/<missão>/, agrupados por missão
// O status é a pasta; mudar de status é mover o arquivo (regras em AGENTS.md da guilda).
import { readdirSync, readFileSync, writeFileSync, renameSync, existsSync, mkdirSync, statSync } from "node:fs";
import { join, basename } from "node:path";

const ROOT = process.env.GUILDA_DIR || "__GUILDA_DIR__";
const STATUS = ["pendentes", "em-andamento", "concluidas"];
const FORMAS = ["missao", "dungeon", "suporte"]; // missão comum, dungeon (várias threads) ou suporte a outra pessoa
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
      const text = readFileSync(path, "utf8");
      const fm = front(text);
      // Dungeon: as threads são as linhas "- ..." da seção "## Threads".
      const at = text.search(/^## Threads/m);
      const tail = at >= 0 ? text.slice(at).split(/\r?\n/).slice(1) : [];
      const end = tail.findIndex((l) => /^## /.test(l));
      // Linha: "- [estado] AAAA-MM-DD (agente ★N): foco" (estado = fazendo | aguardando | concluida; sem estado =
      // aguardando). ★N é a dificuldade da própria thread (define modelo e nível); sem ela, vale a da missão.
      const lista = (end >= 0 ? tail.slice(0, end) : tail).filter((l) => /^\s*-\s+\S/.test(l)).map((l, i) => {
        const m = l.match(/^\s*-\s+(?:\[(\w+)\]\s*)?(\d{4}-\d{2}-\d{2})?\s*(?:\(([^)]+)\))?\s*:?\s*(.*)$/);
        const estado = ["fazendo", "aguardando", "concluida"].includes(m?.[1]) ? m[1] : "aguardando";
        const par = (m?.[3] ?? "").trim();
        const d = Number.parseInt(par.match(/★\s*(\d)/)?.[1] ?? "", 10);
        return { n: i + 1, estado, data: m?.[2] ?? "", agente: par.replace(/[,·]?\s*★\s*\d/, "").trim(), dificuldade: d >= 1 && d <= 5 ? d : 0, foco: (m?.[4] ?? l).trim() };
      });
      const threads = lista.length;
      const nivel = Number.parseInt(fm.dificuldade, 10);
      return {
        dificuldade: nivel >= 1 && nivel <= 5 ? nivel : 0, dungeon: fm.forma === "dungeon", forma: FORMAS.includes(fm.forma) ? fm.forma : "missao", para: fm.para || "", fase: FASES.includes(fm.fase) ? fm.fase : "", threads, lista,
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

// Fases da missão Solo: análise (melhor modelo) → execução (modelo pelo nível).
const FASES = ["analise", "execucao", "executando"];

function add(titulo, tipo, projeto, dificuldade, formaIn, paraIn) {
  const forma = FORMAS.includes(formaIn) ? formaIn : "missao";
  const para = forma === "suporte" ? String(paraIn ?? "").replace(/[\r\n]+/g, " ").trim() : "";
  const nivel = Math.min(5, Math.max(1, Number.parseInt(dificuldade, 10) || 1));
  const proj = (projeto ?? "").trim();
  if (proj && !existsSync(join(ROOT, "projetos", basename(proj)))) throw new Error("projeto não adotado (rode adopt.mjs)");
  const t = (titulo ?? "").replace(/[\r\n]+/g, " ").trim();
  if (!t) throw new Error("título vazio");
  const kind = TYPES.includes(tipo) ? tipo : "task";
  mkdirSync(dir("pendentes"), { recursive: true });
  let name = `${today()}-${slug(t)}.md`, n = 2;
  while (STATUS.some((s) => existsSync(join(dir(s), name)))) name = `${today()}-${slug(t)}-${n++}.md`;
  const body = `---\ntitulo: ${t}\nagente: \nprojeto: ${proj}\ntipo: ${kind}\ndificuldade: ${nivel}\n${forma !== "missao" ? `forma: ${forma}\n` : ""}${para ? `para: ${para}\n` : ""}criada: ${today()}\natualizada: ${today()}\n---\n\n## Objetivo\n${t}\n\n## Contexto\n\n## Critérios de pronto\n- [ ] \n\n## Andamento\n\n## Próximo passo\n\n## Resultado\n${forma === "dungeon" ? "\n## Threads\n" : ""}`;
  writeFileSync(join(dir("pendentes"), name), body, { flag: "wx" });
  return { file: name };
}

// Muda um campo permitido da frontmatter: titulo (renomear) ou dificuldade (1 a 5).
function set(file, campo, valor) {
  if (basename(file) !== file || !file.endsWith(".md")) throw new Error("arquivo inválido");
  const from = STATUS.find((s) => existsSync(join(dir(s), file)));
  if (!from) throw new Error("tarefa não encontrada");
  let v = String(valor ?? "").replace(/[\r\n]+/g, " ").trim();
  if (campo === "titulo") { if (!v) throw new Error("título vazio"); }
  else if (campo === "dificuldade") { const n = Number.parseInt(v, 10); if (!(n >= 1 && n <= 5)) throw new Error("dificuldade de 1 a 5"); v = String(n); }
  else if (campo === "fase") { if (!FASES.includes(v)) throw new Error(`fase: ${FASES.join(" | ")}`); }
  else throw new Error("campo não permitido");
  const path = join(dir(from), file);
  writeFileSync(path, setFront(readFileSync(path, "utf8"), { [campo]: v, atualizada: today() }));
  return { file, [campo]: v };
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

// Documentos gerados pelas IAs (PDF, planilha, imagem, texto...): ficam em documentos/<AAAA-MM-DD-titulo-da-missao>/
// (mesmo nome do arquivo da missão que mandou construir) ou em documentos/avulsos/ quando não há missão.
// Cada pasta é ligada à missão pelo nome do arquivo (título, IA e status vêm do cartão da missão).
function docs() {
  const raiz = join(ROOT, "documentos");
  const missoes = {};
  for (const s of STATUS) {
    let files = [];
    try { files = readdirSync(dir(s)).filter((f) => f.endsWith(".md")); } catch {}
    for (const f of files) {
      try { const fm = front(readFileSync(join(dir(s), f), "utf8")); missoes[f.replace(/\.md$/, "")] = { titulo: fm.titulo || f, agente: fm.agente || "", status: s }; } catch {}
    }
  }
  const lerPasta = (abs, rel) => {
    const out = [];
    let itens = [];
    try { itens = readdirSync(abs, { withFileTypes: true }); } catch { return out; }
    for (const e of itens) {
      if (e.name.startsWith(".") || e.name.toLowerCase() === "readme.md") continue;
      const p = join(abs, e.name);
      if (e.isDirectory()) { out.push(...lerPasta(p, rel ? `${rel}/${e.name}` : e.name)); continue; }
      try { const st = statSync(p); out.push({ nome: rel ? `${rel}/${e.name}` : e.name, caminho: p, ext: (e.name.split(".").pop() || "").toLowerCase(), tamanho: st.size, mtime: Math.floor(st.mtimeMs / 1000) }); } catch {}
    }
    return out;
  };
  const grupos = [];
  let pastas = [];
  try { pastas = readdirSync(raiz, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith(".")); } catch {}
  for (const e of pastas) {
    const arquivos = lerPasta(join(raiz, e.name), "").sort((a, b) => b.mtime - a.mtime);
    if (!arquivos.length) continue;
    const m = missoes[e.name];
    grupos.push({ pasta: e.name, titulo: m?.titulo ?? (e.name === "avulsos" ? "Avulsos (sem missão)" : e.name), agente: m?.agente ?? "", status: m?.status ?? "", arquivos, recente: arquivos[0].mtime });
  }
  // Arquivos soltos na raiz de documentos/ entram em "avulsos".
  let soltos = [];
  try { soltos = readdirSync(raiz, { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith(".") && e.name.toLowerCase() !== "readme.md"); } catch {}
  if (soltos.length) {
    const arquivos = soltos.map((e) => { const p = join(raiz, e.name); const st = statSync(p); return { nome: e.name, caminho: p, ext: (e.name.split(".").pop() || "").toLowerCase(), tamanho: st.size, mtime: Math.floor(st.mtimeMs / 1000) }; }).sort((a, b) => b.mtime - a.mtime);
    const av = grupos.find((g) => g.pasta === "avulsos");
    if (av) { av.arquivos.push(...arquivos); av.arquivos.sort((a, b) => b.mtime - a.mtime); av.recente = av.arquivos[0].mtime; }
    else grupos.push({ pasta: "avulsos", titulo: "Avulsos (sem missão)", agente: "", status: "", arquivos, recente: arquivos[0].mtime });
  }
  grupos.sort((a, b) => b.recente - a.recente);
  return { raiz, grupos };
}


try {
  const [cmd, a, b, c] = process.argv.slice(2);
  const result = cmd === "add" ? add(a, b, c, process.argv[6], process.argv[7], process.argv[8]) : cmd === "set" ? set(a, b, c) : cmd === "move" ? move(a, b) : cmd === "docs" ? docs() : list();
  process.stdout.write(JSON.stringify({ ok: true, ...result }));
} catch (e) {
  process.stdout.write(JSON.stringify({ ok: false, error: String(e.message ?? e) }));
  process.exitCode = 1;
}
