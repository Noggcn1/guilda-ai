#!/usr/bin/env node
// "Quando usar" de cada skill, definido pela guilda em <base>/regras/skills-uso.md (uma seção "## <nome>" por skill).
// Folha no Grimório: estado confirmado = 🍃 verde (a pessoa revisou); sugerido = 🍂 amarela (classificação do Jev,
// falta revisar, já conta nas recomendações); sem seção = ⬜ branca (fica fora das recomendações).
//   node uso.mjs ler                     -> JSON { nome: { estado, quando, naoQuando, tipos[], areas[], palavras[] } }
//   node uso.mjs salvar <nome> <json>    -> grava/substitui a seção com estado: confirmado
//   node uso.mjs salvar <nome> <quando> <naoQuando> <tipos> <areas> <palavras>   (mesmo, campo a campo)
//   node uso.mjs sugerir [nome...]       -> o Jev classifica (tipos + áreas) as skills sem seção e grava estado: sugerido.
//                                           Sem nomes: todas as instaladas sem seção, menos as de plugin (essas só pelo
//                                           botão da linha, uma a uma). Nunca sobrescreve uma seção existente.
// O Jev só julga (noul); o texto de "quando usar" vem da descrição do autor e a pessoa refina ao confirmar.
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chamarJev, probNoul } from "../guild-menu/jev.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.GUILDA_DIR || "__GUILDA_DIR__";
export const TIPOS = ["task", "estudo", "analise", "correcao", "melhoria"];
export const AREAS = ["codigo", "revisao", "documentos", "design", "diagrama", "dados", "pesquisa", "web", "ensino", "skills", "planejamento"];
const DESC_AREA = {
  codigo: "writing or changing code", revisao: "reviewing or auditing code or changes", documentos: "writing documents, reports, manuals",
  design: "visual or UI design", diagrama: "drawing diagrams", dados: "data analysis, spreadsheets, charts", pesquisa: "research and comparing sources",
  web: "browsing or automating web pages", ensino: "teaching or explaining (courses, tutorials)", skills: "creating or editing AI skills/plugins",
  planejamento: "planning, stress-testing decisions, breaking work into steps",
};
const DESC_TIPO = { task: "a generic task", estudo: "a feasibility study", analise: "an analysis for a future demand", correcao: "a bug fix", melhoria: "an improvement to existing work" };
const LIMIAR = 0.6;
const NOME_OK = /^[\w.:-]+$/;
const CABECALHO = `# Uso das skills

Quando cada skill entra numa missão, definido pela guilda (não só pela descrição do autor). Lido pelo Grimório, pelo
\`board.mjs jev\` (escolha das skills de cada missão/thread) e por todas as IAs (AGENTS.md).

- \`estado: confirmado\` = 🍃 folha verde (a pessoa revisou). \`estado: sugerido\` = 🍂 folha amarela (classificação
  do Jev, falta revisar; já conta nas recomendações). Skill sem seção = ⬜ folha branca (fica fora das recomendações).
- Só a pessoa confirma (pelo Grimório ou editando aqui). IA nenhuma muda \`estado\` para confirmado.
- \`tipos\`: ${TIPOS.join(", ")}. \`areas\`: ${AREAS.join(", ")}.
- \`traduzir: sim\` = o texto veio da descrição do autor: a próxima IA que iniciar uma missão traduz "quando usar" e
  "quando não usar" para o idioma da pessoa e apaga a linha (sem mudar \`estado\`).
`;

export const arquivoUso = (root = BASE) => join(root, "regras", "skills-uso.md");
const semAcento = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const lista = (v) => (Array.isArray(v) ? v : String(v ?? "").split(",")).map((x) => String(x).replace(/[\r\n]+/g, " ").trim()).filter(Boolean);
const limpo = (v) => String(v ?? "").replace(/[\r\n]+/g, " ").trim();
const CAMPOS = { estado: "estado", "quando usar": "quando", "quando nao usar": "naoQuando", tipos: "tipos", tipo: "tipos", areas: "areas", area: "areas", palavras: "palavras", "palavras-chave": "palavras", traduzir: "traduzir" };

// Separa o arquivo em cabeçalho + seções cruas (tolerante: campos faltando, ordem livre, acentos).
function partes(texto) {
  const blocos = texto.split(/^(?=## )/m);
  const cab = blocos[0].startsWith("## ") ? "" : blocos.shift();
  const secoes = new Map();
  for (const b of blocos) {
    const nome = b.match(/^## +(.+?)\s*$/m)?.[1]?.trim();
    if (nome) secoes.set(nome, b.replace(/\s+$/, "") + "\n");
  }
  return { cab, secoes };
}

function analisar(bloco) {
  const out = { estado: "sugerido", quando: "", naoQuando: "", tipos: [], areas: [], palavras: [] };
  for (const linha of bloco.split(/\r?\n/).slice(1)) {
    const m = linha.match(/^\s*[-*]\s*([^:]+):\s*(.*)$/);
    const campo = m && CAMPOS[semAcento(m[1].trim())];
    if (!campo) continue;
    const v = m[2].replace(/\s+\(confirmado = .*$/, "").trim();
    if (campo === "estado") out.estado = semAcento(v).startsWith("confirm") ? "confirmado" : "sugerido";
    else if (campo === "tipos" || campo === "areas") out[campo] = lista(v).map(semAcento);
    else if (campo === "palavras") out.palavras = lista(v);
    else if (campo === "traduzir") out.traduzir = /^(sim|s|yes|true|1)$/i.test(v);
    else out[campo] = v;
  }
  return out;
}

export function lerUso(root = BASE) {
  let texto = "";
  try { texto = readFileSync(arquivoUso(root), "utf8"); } catch { return {}; }
  const out = {};
  for (const [nome, bloco] of partes(texto).secoes) out[nome] = analisar(bloco);
  return out;
}

const folhaDe = (u) => (!u ? "branca" : u.estado === "confirmado" ? "verde" : "amarela");
export { folhaDe };

function formatar(nome, u) {
  return `## ${nome}\n- estado: ${u.estado}\n- quando usar: ${limpo(u.quando)}\n- quando não usar: ${limpo(u.naoQuando)}\n- tipos: ${lista(u.tipos).join(", ")}\n- areas: ${lista(u.areas).join(", ")}\n- palavras: ${lista(u.palavras).join(", ")}\n${u.traduzir ? "- traduzir: sim\n" : ""}`;
}

// Relê o arquivo, aplica a mudança e grava atômico (tmp + rename), em ordem alfabética.
function gravar(root, mudar) {
  const arq = arquivoUso(root);
  let texto = "";
  try { texto = readFileSync(arq, "utf8"); } catch {}
  const { cab, secoes } = partes(texto);
  if (!mudar(secoes)) return false;
  const corpo = [...secoes.keys()].sort((a, b) => a.localeCompare(b)).map((k) => secoes.get(k)).join("\n");
  mkdirSync(dirname(arq), { recursive: true });
  const tmp = `${arq}.${process.pid}.tmp`;
  try {
    writeFileSync(tmp, `${(cab || CABECALHO).replace(/\s+$/, "")}\n\n${corpo}`);
    renameSync(tmp, arq);
  } finally { if (existsSync(tmp)) unlinkSync(tmp); }
  return true;
}

export function salvar(nome, dados, root = BASE) {
  if (!NOME_OK.test(nome ?? "")) throw new Error("nome de skill inválido");
  const d = typeof dados === "string" ? JSON.parse(dados) : dados ?? {};
  const u = {
    estado: "confirmado", quando: limpo(d.quando), naoQuando: limpo(d.naoQuando),
    tipos: lista(d.tipos).map(semAcento).filter((t) => TIPOS.includes(t)),
    areas: lista(d.areas).map(semAcento).filter((a) => AREAS.includes(a)),
    palavras: lista(d.palavras).slice(0, 12),
  };
  gravar(root, (s) => { s.set(nome, formatar(nome, u)); return true; });
  return { nome, ...u };
}

// Skills instaladas (scan.mjs), uma por nome.
export function instaladas() {
  const todas = JSON.parse(execFileSync(process.execPath, [join(AQUI, "scan.mjs")], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));
  const porNome = new Map();
  for (const s of todas) if (!porNome.has(s.name) || porNome.get(s.name).origem === "plugin") porNome.set(s.name, s);
  return [...porNome.values()];
}

function corpoSkill(path) {
  try { return corte(readFileSync(path, "utf8").replace(/^---\r?\n[\s\S]*?\r?\n---\s*/, "").replace(/\s+/g, " ").trim(), 800); } catch { return ""; }
}

// Corta por ponto de código (não parte emoji ao meio: o Jev recusa Unicode inválido).
const corte = (t, n) => [...String(t ?? "")].slice(0, n).join("");

const PARADAS = new Set("this that with when from your into about using used user users like also only them they then than have will skill skills should after before which while other their there these those each such some more most make makes when whenever does want wants asks".split(" "));
function palavrasDe(nome, desc) {
  const out = [];
  for (const p of nome.split(/[-_:.]+/)) if (p.length > 2 && !out.includes(p.toLowerCase())) out.push(p.toLowerCase());
  const freq = new Map();
  for (const w of semAcento(desc).match(/[a-z][a-z-]{4,}/g) ?? []) if (!PARADAS.has(w)) freq.set(w, (freq.get(w) ?? 0) + 1);
  for (const [w] of [...freq].sort((a, b) => b[1] - a[1])) { if (out.length >= 5) break; if (!out.includes(w)) out.push(w); }
  return out.slice(0, 5);
}

const primeiraFrase = (d) => { const f = (d.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? d).trim(); return [...f].length > 200 ? `${corte(f, 197)}…` : f; };

// Uma chamada ao Jev por skill: 5 perguntas de tipo + 11 de área, todas noul.
function classificar(s, root) {
  const questions = {};
  for (const t of TIPOS) questions[`tipo_${t}`] = { type: "noul", instructions: `Loading this skill at the start of the work helps in a mission of type '${t}' (${DESC_TIPO[t]}).` };
  for (const a of AREAS) questions[`area_${a}`] = { type: "noul", instructions: `Loading this skill at the start of the work helps in tasks of the area '${a}' (${DESC_AREA[a]}).` };
  const pedido = { state: { contexto: "An AI agent may load this skill at the start of a mission. Judge only from the skill's own text.", skill: { name: s.name, description: corte(s.description, 1000), inicio_do_skill_md: corpoSkill(s.path) } }, questions };
  const r = chamarJev(pedido, { root, timeout: 60 });
  const sim = (k) => (probNoul(r.answers?.[k]) ?? 0) >= LIMIAR;
  return { tipos: TIPOS.filter((t) => sim(`tipo_${t}`)), areas: AREAS.filter((a) => sim(`area_${a}`)), custo: r.usage?.cost ?? 0 };
}

export function sugerir(nomes = [], root = BASE) {
  const uso = lerUso(root);
  const todas = instaladas();
  const alvo = nomes.length ? nomes.map((n) => todas.find((s) => s.name === n) ?? { name: n, missing: true }) : todas.filter((s) => s.origem !== "plugin" && !uso[s.name]);
  const gravadas = [], puladas = [], erros = [];
  let custo = 0;
  for (const s of alvo) {
    if (!NOME_OK.test(s.name)) { puladas.push(s.name); continue; }
    if (s.missing) { erros.push(`${s.name}: não instalada`); continue; }
    if (uso[s.name]) { puladas.push(s.name); continue; }
    try {
      const c = classificar(s, root);
      custo += c.custo;
      const u = { estado: "sugerido", quando: primeiraFrase(s.description), naoQuando: "", tipos: c.tipos, areas: c.areas, palavras: palavrasDe(s.name, s.description), traduzir: true };
      // Relê antes de gravar: a pessoa pode ter confirmado a skill enquanto o Jev pensava.
      if (gravar(root, (sec) => { if (sec.has(s.name)) return false; sec.set(s.name, formatar(s.name, u)); return true; })) gravadas.push(s.name);
      else puladas.push(s.name);
    } catch (e) { erros.push(`${s.name}: ${e.message}`); if (/não instalada|não definida|não encontrado/.test(e.message)) break; }
  }
  return { gravadas, puladas, erros, custo };
}

const direto = process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
if (direto) {
  try {
    const [cmd, ...resto] = process.argv.slice(2);
    // salvar <nome> <json>  ou  salvar <nome> <quando> <naoQuando> <tipos> <areas> <palavras> (o painel usa este)
    const dados = resto.length > 2 ? { quando: resto[1], naoQuando: resto[2], tipos: resto[3], areas: resto[4], palavras: resto[5] } : resto[1];
    const out = cmd === "salvar" ? salvar(resto[0], dados) :cmd === "sugerir" ? sugerir(resto) : lerUso();
    process.stdout.write(JSON.stringify(cmd === "salvar" || cmd === "sugerir" ? { ok: true, ...out } : out));
  } catch (e) {
    process.stdout.write(JSON.stringify({ ok: false, error: String(e.message ?? e) }));
    process.exitCode = 1;
  }
}
