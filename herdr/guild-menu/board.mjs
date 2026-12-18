#!/usr/bin/env node
// Quadro da guilda: tarefas em Markdown dentro de <GUILDA_DIR>/tarefas/<status>/.
//   node board.mjs list                 -> JSON com as tarefas por status
//   node board.mjs add <titulo> [tipo] [projeto] [dificuldade] [forma] [para]  -> cria em pendentes (tipo: task | estudo | analise | correcao | melhoria)
//   node board.mjs move <arquivo> <status>
//   node board.mjs docs                 -> JSON com os documentos de documentos/<missão>/, agrupados por missão
//   node board.mjs jev <arquivo> [foco] -> estrelas (1 a 5) que o Jev dá para PLANEJAR a missão (skill jev-openrouter);
//                                          com foco, para EXECUTAR aquela thread (vira o ★N da linha em ## Threads).
//                                          Na mesma chamada escolhe até 6 skills (regras/skills-uso.md): missão grava
//                                          "skills:" na frontmatter; thread só devolve (a central põe "+skill" na linha)
//   node board.mjs triagem-nota <arq.md> <falta|risco> <certo|falso|perdido>  -> registra o veredito da pessoa no Andamento
//   node board.mjs triagem-relatorio    -> junta os vereditos e sugere cortes para a triagem
//   node board.mjs triagem "<texto>"    -> o Jev diz se falta informação e se a mudança é arriscada (nada é gravado)
// O status é a pasta; mudar de status é mover o arquivo (regras em AGENTS.md da guilda).
import { readdirSync, readFileSync, writeFileSync, renameSync, existsSync, mkdirSync, statSync } from "node:fs";
import { join, basename } from "node:path";
import { consentir, chamarJev, probNoul } from "./jev.mjs";
import { instaladas, lerUso } from "../skills-menu/uso.mjs";

const ROOT = process.env.GUILDA_DIR || "__GUILDA_DIR__";
const STATUS = ["pendentes", "em-andamento", "concluidas"];
const FORMAS = ["missao", "dungeon", "suporte"]; // missão comum, dungeon (várias threads) ou suporte a outra pessoa
const TYPES = ["task", "estudo", "analise", "correcao", "melhoria"];
const today = () => new Date().toLocaleDateString("sv-SE");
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

// Nome de aventureiro de cada thread, fixo pelo número dela.
const AVENTUREIROS = ["Aldric", "Brienne", "Corvo", "Dara", "Elric", "Freya", "Gareth", "Hilda", "Ivar", "Juna", "Kael", "Lyra", "Magnus", "Nadia", "Orin", "Petra", "Quill", "Runa", "Soren", "Tess"];
const aventureiro = (n) => AVENTUREIROS[(n - 1) % AVENTUREIROS.length] + (n > AVENTUREIROS.length ? ` ${Math.ceil(n / AVENTUREIROS.length)}` : "");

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
      // Linha: "- [estado] AAAA-MM-DD (agente ★N +skill): foco" (estado = fazendo | aguardando | concluida; sem estado =
      // aguardando). ★N é a dificuldade da própria thread (define modelo e nível); sem ela, vale a da missão.
      // +skill (opcional, até 6): skills que a thread carrega no início (escolhidas pelo Jev).
      const lista = (end >= 0 ? tail.slice(0, end) : tail).filter((l) => /^\s*-\s+\S/.test(l)).map((l, i) => {
        const m = l.match(/^\s*-\s+(?:\[(\w+)\]\s*)?(\d{4}-\d{2}-\d{2})?\s*(?:\(([^)]+)\))?\s*:?\s*(.*)$/);
        const estado = ["fazendo", "aguardando", "concluida"].includes(m?.[1]) ? m[1] : "aguardando";
        const par = (m?.[3] ?? "").trim();
        const d = Number.parseInt(par.match(/★\s*(\d)/)?.[1] ?? "", 10);
        const skills = [...par.matchAll(/\+([\w.:-]+)/g)].map((x) => x[1]);
        return { n: i + 1, nome: aventureiro(i + 1), estado, data: m?.[2] ?? "", agente: par.replace(/[,·]?\s*★\s*\d/, "").replace(/[,·]?\s*\+[\w.:-]+/g, "").trim(), dificuldade: d >= 1 && d <= 5 ? d : 0, skills, foco: (m?.[4] ?? l).trim() };
      });
      const threads = lista.length;
      const nivel = Number.parseInt(fm.dificuldade, 10);
      return {
        dificuldade: nivel >= 1 && nivel <= 5 ? nivel : 0, dungeon: fm.forma === "dungeon", forma: FORMAS.includes(fm.forma) ? fm.forma : "missao", para: fm.para || "", origem: fm.origem || "", plano: fm.fase === "aprovacao" ? section(text, "Plano") : "", fase: FASES.includes(fm.fase) ? fm.fase : "", threads, lista,
        file: f, path, status: s,
        titulo: fm.titulo || f.replace(/\.md$/, ""),
        agente: fm.agente || "", projeto: fm.projeto || "", tipo: fm.tipo || "task", skills: listaSkills(fm.skills),
        atualizada: fm.atualizada || fm.criada || "", mtime: statSync(path).mtimeMs,
      };
    }).sort((a, b) => b.mtime - a.mtime);
  }
  let projetos = [];
  try { projetos = readdirSync(join(ROOT, "projetos"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort(); } catch {}
  // "Quando usar" de cada skill (regras/skills-uso.md): o painel mostra junto do nome da skill.
  // traduzirSkills: entradas com "traduzir: sim" (texto do autor); a próxima IA que abrir traduz para o idioma da pessoa.
  let usoSkills = {}, traduzirSkills = [];
  try {
    const uso = lerUso(ROOT);
    usoSkills = Object.fromEntries(Object.entries(uso).map(([k, u]) => [k, u.quando]));
    traduzirSkills = Object.keys(uso).filter((k) => uso[k].traduzir);
  } catch {}
  return { root: ROOT, projetos, usoSkills, traduzirSkills, ...out };
}

const SKILL_OK = /^[\w.:-]+$/;
const listaSkills = (v) => String(v ?? "").split(",").map((x) => x.trim()).filter((x) => SKILL_OK.test(x)).slice(0, 6);

function slug(t) {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").slice(0, 50).replace(/^-+|-+$/g, "") || "tarefa";
}

// Fases da missão Solo: análise (modelo pelas estrelas que o Jev dá ao plano) → execução (modelo pelo nível, até ★3).
const FASES = ["analise", "aprovacao", "execucao", "executando"];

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
  const body = `---\ntitulo: ${t}\nagente: \nprojeto: ${proj}\ntipo: ${kind}\ndificuldade: ${nivel}\n${forma !== "missao" ? `forma: ${forma}\n` : ""}${para ? `para: ${para}\n` : ""}criada: ${today()}\natualizada: ${today()}\n---\n\n## Objetivo\n${t}\n\n## Contexto\n- Situação atual: \n- O que mudar: \n- Ambiente (produção ou teste): \n- Como conferir: \n\n## Critérios de pronto\n- [ ] \n\n## Andamento\n\n## Próximo passo\n\n## Resultado\n${forma === "dungeon" ? "\n## Threads\n" : ""}`;
  writeFileSync(join(dir("pendentes"), name), body, { flag: "wx" });
  return { file: name };
}

// Muda um campo permitido da frontmatter: titulo (renomear) ou dificuldade (1 a 5).
function section(text, name) {
  return text.split(/^##[ \t]+/m).slice(1).find(s => s.split("\n")[0].trim() === name)
    ?.split("\n").slice(1).join("\n").replace(/<!--[\s\S]*?-->/g, "").trim() || "";
}

function set(file, campo, valor, approve = false) {
  if (basename(file) !== file || !file.endsWith(".md")) throw new Error("arquivo inválido");
  const from = STATUS.find((s) => existsSync(join(dir(s), file)));
  if (!from) throw new Error("tarefa não encontrada");
  let v = String(valor ?? "").replace(/[\r\n]+/g, " ").trim();
  if (campo === "titulo") { if (!v) throw new Error("título vazio"); }
  else if (campo === "dificuldade") { const n = Number.parseInt(v, 10); if (!(n >= 1 && n <= 5)) throw new Error("dificuldade de 1 a 5"); v = String(n); }
  else if (campo === "fase") { if (!FASES.includes(v)) throw new Error(`fase: ${FASES.join(" | ")}`); }
  else if (campo === "skills") { v = listaSkills(v).join(", "); }
  else throw new Error("campo não permitido");
  const path = join(dir(from), file);
  const text = readFileSync(path, "utf8");
  if (campo === "fase") {
    const fase = front(text).fase;
    if (["aprovacao", "execucao"].includes(v) && !section(text, "Plano")) throw new Error("Preencha ## Plano");
    if (v === "execucao" && (!approve || fase !== "aprovacao")) throw new Error("Aprove o plano no cartão");
    if (v === "executando" && fase !== "execucao") throw new Error("Execução indisponível");
  }
  writeFileSync(path, setFront(text, { [campo]: v, atualizada: today() }));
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
  const text = readFileSync(src, "utf8");
  const changes = { atualizada: today() };
  if (to === "concluidas") {
    const missing = [!front(text).agente && "agente", !section(text, "Resultado") && "## Resultado"].filter(Boolean);
    if (missing.length) throw new Error("Preencha " + missing.join(" e "));
    changes.fase = "";
  }
  writeFileSync(src, setFront(text, changes));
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

// Jev (skill jev-openrouter, de quem a tiver instalada): dá estrelas (1 a 5) à complexidade de PLANEJAR a missão
// ou, com foco, de EXECUTAR uma thread (toda thread nova passa por aqui; as estrelas viram o ★N dela).
// O painel abre a fase de plano no modelo dessas estrelas (tabela "Dificuldade → modelo" do AGENTS.md), em vez de
// sempre no mais caro. Sem a skill, a chave ou a rede, dá erro e o painel usa o nível da missão.
// Pré-filtro local das skills para o Jev: só as instaladas com folha (verde ou amarela) em regras/skills-uso.md.
// +3 se o tipo da missão está em "tipos"; +1 por palavra-chave ou área encontrada no texto. As 8 maiores (> 0).
function candidatasSkills(fm, texto) {
  const norm = (x) => String(x).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  let uso, nomes;
  try { uso = lerUso(ROOT); nomes = new Map(instaladas().map((s) => [s.name, s.description])); } catch { return []; }
  const words = x => " " + norm(x).replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";
  const t = words(texto), tipo = norm(fm.tipo || "task");
  return Object.entries(uso).filter(([nome]) => nomes.has(nome)).map(([nome, u]) => {
    let pts = u.tipos.includes(tipo) ? 3 : 0;
    for (const w of [...u.palavras, ...u.areas]) if (w && t.includes(words(w))) pts++;
    return { nome, pts, quando: u.quando, naoQuando: u.naoQuando, descricao: String(nomes.get(nome) ?? "").slice(0, 300) };
  }).filter((c) => c.pts > 0).sort((a, b) => b.pts - a.pts || a.nome.localeCompare(b.nome)).slice(0, 8);
}

// Triagem: dois alertas do Jev, só com o texto corrido do pedido. São opinião: só avisam. Vai numa chamada separada das
// estrelas: junto com os campos da missão (vazios inclusive), ele via falta de informação em pedido completo.
// Critérios e cortes ajustados com 20 pedidos fictícios difíceis e provados em outros 20 (risco 60/60, falta 53/60).
const TRIAGEM = {
  falta: {
    corte: 0.8, frase: "Falta no pedido informação essencial para começar: não dá para saber o que exatamente mudar ou como conferir que ficou pronto.",
    criterios: {
      true: "O pedido se contradiz com o aceite, remete a algo combinado que não está escrito, diz que o anexo não existe, junta pedidos sem dizer como conferir cada um, ou não diz o que mudar.",
      false: "Dá para começar com o que está escrito. Anexo citado como entregue, detalhe técnico que se descobre no sistema, pedido curto e óbvio ou mudança perigosa não contam como falta.",
    },
  },
  risco: {
    corte: 0.5, frase: "A mudança pode causar prejuízo sério se sair errada: mexe em dados de produção, dinheiro, nota fiscal, login ou permissões.",
    criterios: {
      true: "Errar afeta dinheiro, cobrança, imposto, estoque, dado pessoal, acesso, segurança ou integração em uso, mesmo que o pedido diga que é simples.",
      false: "Só consulta, estudo, documento, texto de tela, aparência ou ambiente de teste isolado, mesmo que cite produção, senha, nota ou pagamento.",
    },
  },
};
const perguntasTriagem = () => Object.fromEntries(Object.entries(TRIAGEM).map(([k, v]) => [k, { type: "noul", instructions: v.frase, criteria: v.criterios }]));
function lerTriagem(answers) {
  return Object.fromEntries(Object.entries(TRIAGEM).map(([k, v]) => { const p = probNoul(answers?.[k]); return [k, { alerta: p !== null && p >= v.corte, p }]; }));
}
// Texto enviado à triagem: partes rotuladas, sem os itens vazios do modelo ("- [ ] ...", "- Como conferir: ").
// O rótulo deixa o Jev separar "não disse como conferir" de "ainda não escrevi".
const secaoDe = (text, nome) => text.match(new RegExp(`^## ${nome}\\s*\\r?\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"))?.[1].trim().slice(0, 1500) ?? "";
const limpar = (x) => String(x ?? "").replace(/^- \[.\]\s*(\.\.\.)?\s*$/gm, "").replace(/^- [^:\n]{3,40}:\s*$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
// Opt-in: só vai ao Jev o que a pessoa escrever na linha "resumo-jev:" da ficha (projetos/<nome>/projeto.md), até 200 caracteres.
function resumoProjeto(proj) {
  try {
    const t = readFileSync(join(ROOT, "projetos", basename(String(proj ?? "")), "projeto.md"), "utf8");
    return t.match(/^resumo-jev:[ \t]*(.+)$/m)?.[1].trim().slice(0, 200) ?? "";
  } catch { return ""; }
}
function textoPedido(text) {
  const fm = front(text);
  return [["Projeto", resumoProjeto(fm.projeto)], ["Título", fm.titulo], ["Objetivo", secaoDe(text, "Objetivo")], ["Contexto", secaoDe(text, "Contexto")], ["Critérios de pronto", secaoDe(text, "Critérios de pronto")]]
    .map(([r, x]) => [r, limpar(x)]).filter(([, x]) => x).map(([r, x]) => `[${r}] ${x}`).join("\n");
}
function triagem(texto) {
  // Aceita o nome de uma missão (.md): relê o arquivo, útil depois de preencher o Contexto.
  if (/^[^/\\]+\.md$/.test(String(texto ?? ""))) {
    const de = STATUS.find((s) => existsSync(join(dir(s), texto)));
    if (!de) throw new Error("tarefa não encontrada");
    texto = textoPedido(readFileSync(join(dir(de), texto), "utf8"));
  }
  texto = String(texto ?? "").trim();
  if (!texto) throw new Error("informe o texto do pedido");
  const out = chamarJev({ state: { demanda: texto.slice(0, 4000) }, questions: perguntasTriagem() }, { root: ROOT, timeout: 15 });
  return { ...lerTriagem(out.answers), custo: out.usage?.cost ?? null, modelo: out.model ?? "" };
}

// Andamento: acrescenta uma linha no fim da seção "## Andamento" (antes da próxima seção).
function andamento(path, linha) {
  const t = readFileSync(path, "utf8");
  const m = t.match(/^## Andamento[^\n]*\n/m);
  if (!m) return;
  const ini = m.index + m[0].length;
  const prox = t.slice(ini).search(/^## /m);
  const fim = prox < 0 ? t.length : ini + prox;
  const corpo = t.slice(ini, fim).replace(/\s+$/, "");
  writeFileSync(path, t.slice(0, ini) + (corpo ? corpo + "\n" : "") + linha + "\n" + (prox < 0 ? "" : "\n") + t.slice(fim));
}
const fmtP = (a) => `p=${a.p === null || a.p === undefined ? "?" : a.p.toFixed(2)} ${a.alerta ? "alerta" : "ok"}`;
function acharMissao(file) {
  if (basename(file ?? "") !== file || !file.endsWith(".md")) throw new Error("arquivo inválido");
  const s = STATUS.find((x) => existsSync(join(dir(x), file)));
  if (!s) throw new Error("tarefa não encontrada");
  return join(dir(s), file);
}
// Registra o que a pessoa concluiu sobre um alerta: certo (alerta correto), falso (alarme falso) ou perdido (devia ter alertado).
function triagemNota(file, qual, veredito) {
  if (!["falta", "risco"].includes(qual)) throw new Error("alerta: falta | risco");
  if (!["certo", "falso", "perdido"].includes(veredito)) throw new Error("veredito: certo | falso | perdido");
  andamento(acharMissao(file), `- ${today()} (pessoa): Triagem ${qual}: ${veredito}`);
  return { registrado: true };
}
// Junta o que o Andamento das missões registrou (última triagem do Jev + vereditos da pessoa) e sugere cortes.
function triagemRelatorio() {
  const amostras = { falta: [], risco: [] };
  for (const s of STATUS) {
    let arqs = [];
    try { arqs = readdirSync(dir(s)).filter((f) => f.endsWith(".md")); } catch {}
    for (const f of arqs) {
      const t = readFileSync(join(dir(s), f), "utf8");
      const jevs = [...t.matchAll(/^- .*\(jev\): Triagem: falta p=(\S+) (?:ok|alerta) · risco p=(\S+) (?:ok|alerta)/gm)].pop();
      if (!jevs) continue;
      const p = { falta: Number(jevs[1]), risco: Number(jevs[2]) };
      for (const qual of ["falta", "risco"]) {
        const v = [...t.matchAll(new RegExp(`^- .*\\(pessoa\\): Triagem ${qual}: (certo|falso|perdido)`, "gm"))].pop()?.[1];
        if (v && Number.isFinite(p[qual])) amostras[qual].push({ file: f, p: p[qual], v });
      }
    }
  }
  const out = {};
  for (const qual of ["falta", "risco"]) {
    const a = amostras[qual], corte = TRIAGEM[qual].corte;
    const falsos = a.filter((x) => x.v === "falso"), perdidos = a.filter((x) => x.v === "perdido");
    let sugestao = a.length < 5 ? "poucos dados (menos de 5 vereditos): mantenha o corte" : "corte atual parece bom";
    if (a.length >= 5 && perdidos.length) sugestao = `baixar para ~${Math.max(0.05, Math.min(...perdidos.map((x) => x.p)) - 0.02).toFixed(2)} (alerta perdido)`;
    else if (a.length >= 5 && falsos.length / a.length > 0.25) sugestao = `subir para ~${Math.min(0.95, Math.max(...falsos.map((x) => x.p)) + 0.02).toFixed(2)} (muitos alarmes falsos)`;
    out[qual] = { corte, vereditos: a.length, certo: a.filter((x) => x.v === "certo").length, falso: falsos.length, perdido: perdidos.length, sugestao };
  }
  return out;
}

function jev(file, foco, offline = false) {
  const comparar = foco === "--comparar";
  if (comparar) foco = "";
  if (basename(file ?? "") !== file || !file.endsWith(".md")) throw new Error("arquivo inválido");
  const from = STATUS.find((s) => existsSync(join(dir(s), file)));
  if (!from) throw new Error("tarefa não encontrada");
  const text = readFileSync(join(dir(from), file), "utf8");
  const fm = front(text);
  const secao = (nome) => text.match(new RegExp(`^## ${nome}\\s*\\r?\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"))?.[1].trim().slice(0, 1500) ?? "";
  foco = String(foco ?? "").replace(/\s+/g, " ").trim();
  const thread = foco ? {
    fase: "One thread of this mission: an agent does ONLY this focus, in a fresh conversation, with the mission file as context.",
    thread_foco: foco.slice(0, 600),
  } : null;
  const pedido = {
    state: thread ? {
      ...thread,
      missao: { titulo: fm.titulo || file, tipo: fm.tipo || "task", dificuldade_missao: fm.dificuldade || "?", objetivo: secao("Objetivo"), contexto: secao("Contexto"), proximo_passo: secao("Próximo passo") },
    } : {
      fase: "Planning only: read the code and context, decide what to do and how, write a step-by-step plan (files, risks, tests). No implementation; cheap models execute the plan later.",
      missao: { titulo: fm.titulo || file, tipo: fm.tipo || "task", forma: fm.forma || "solo", dificuldade_declarada: fm.dificuldade || "?", objetivo: secao("Objetivo"), contexto: secao("Contexto"), criterios: secao("Critérios de pronto") },
    },
    questions: {
      estrelas: {
        type: "score",
        instructions: (thread ? "Rate how hard it is to DO this thread's focus well (only the focus, not the whole mission)." : "Rate how hard it is to PLAN this mission well (not to execute it).") + " Consider reasoning difficulty, number of files/components, unknowns, and whether it touches authentication, security, payment or API contracts. Prefer the cheaper level when two fit equally.",
        criteria: ["1 trivial: one obvious change, no design decision", "2 simple: few files, clear path, low risk", "3 medium: several files or a real design choice, moderate risk", "4 hard: many components, security/auth/payment/API contract, costly late errors", "5 very hard or risky: architecture-level, irreversible or high-stakes decisions"],
      },
    },
  };
  // Skills candidatas (até 8, pré-filtro local): o Jev diz, na mesma chamada, se cada uma ajuda (noul).
  const candidatas = candidatasSkills(fm, [fm.titulo, secao("Objetivo"), secao("Contexto"), foco].join(" "));
  // Os dados das skills vão no state (o Jev discrimina bem assim); cada pergunta só aponta para uma delas.
  if (candidatas.length) pedido.state.skills_candidatas = Object.fromEntries(candidatas.map((c, i) => [`skill_${i + 1}`, { name: c.nome, description: c.descricao, quando_usar: c.quando, quando_nao_usar: c.naoQuando }]));
  candidatas.forEach((_c, i) => {
    pedido.questions[`skill_${i + 1}`] = { type: "noul", instructions: `skill_${i + 1} (see skills_candidatas) is relevant to ${thread ? "this thread's focus: the agent doing it" : "this mission: the agents planning and executing it"} would benefit from loading it at the start.` };
  });
  const nivel = n => ({ claude: n === 1 ? "haiku" : n <= 3 ? "sonnet" : "opus", esforco: n <= 2 ? "low" : "medium" });
  const local = { nivel: nivel(Number(fm.dificuldade) || 3), origem: "local", estrelas: Number(fm.dificuldade) || 3, skills: listaSkills(fm.skills || ""), candidatas };
  const fallback = () => comparar ? { local, jev: null } : local;
  if (offline || /^(nao|não)$/i.test(fm.jev)) return fallback();
  let out;
  try { out = chamarJev(pedido, { root: ROOT, timeout: 60 }); }
  catch { return fallback(); }
  const nota = out.answers?.estrelas?.score;
  if (typeof nota !== "number") return fallback();
  const skills = candidatas.map((c, i) => ({ nome: c.nome, p: probNoul(out.answers?.[`skill_${i + 1}`]) ?? 0 }))
    .filter((c) => c.p >= 0.6).sort((a, b) => b.p - a.p).slice(0, 6).map((c) => c.nome);
  if (!foco && !comparar) {
    const path = join(dir(from), file);
    writeFileSync(path, setFront(readFileSync(path, "utf8"), { skills: skills.join(", ") }));
  }
  // Sem os itens de modelo ("- [ ] ..."); se esta chamada falhar, as estrelas seguem valendo.
  let alertas = null;
  if (!foco) try {
    alertas = triagem(textoPedido(text));
    // Registro para medir com pedidos reais (ver triagem-relatorio). Falha em gravar não atrapalha as estrelas.
    try { andamento(join(dir(from), file), `- ${today()} (jev): Triagem: falta ${fmtP(alertas.falta)} · risco ${fmtP(alertas.risco)}`); } catch {}
  } catch {}
  const usoSkills = Object.fromEntries(candidatas.filter((c) => skills.includes(c.nome)).map((c) => [c.nome, c.quando]));
  // O Jev costuma dar estrela baixa a mudança arriscada: com alerta de risco, o plano abre no mínimo em ★3.
  const estrelas = Math.min(5, Math.max(alertas?.risco.alerta ? 3 : 1, Math.round(nota) + 1));
  const result = { origem: "jev", estrelas, nota, ...(alertas ? { triagem: alertas } : {}), skills, usoSkills, candidatas: candidatas.map((c) => c.nome), confianca: out.answers.estrelas.confidence ?? null, custo: out.usage?.cost ?? null, modelo: out.model ?? "" };
  return comparar ? { local, jev: { ...result, nivel: nivel(result.estrelas) } } : result;
}


try {
  const [cmd, a, b, c] = process.argv.slice(2);
  const result = cmd === "consentimento" ? consentir(a) : cmd === "aprovar" ? set(a, "fase", "execucao", true)
    : cmd === "candidatas" ? jev(a, b, true) : cmd === "triagem" ? triagem(a) : cmd === "triagem-nota" ? triagemNota(a, b, c) : cmd === "triagem-relatorio" ? triagemRelatorio()
    : cmd === "add" ? add(a, b, c, process.argv[6], process.argv[7], process.argv[8]) : cmd === "set" ? set(a, b, c) : cmd === "move" ? move(a, b) : cmd === "docs" ? docs() : cmd === "jev" ? jev(a, b) : list();
  process.stdout.write(JSON.stringify({ ok: true, ...result }));
} catch (e) {
  process.stdout.write(JSON.stringify({ ok: false, error: String(e.message ?? e) }));
  process.exitCode = 1;
}
