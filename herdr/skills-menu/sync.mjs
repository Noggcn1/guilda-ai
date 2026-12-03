#!/usr/bin/env node
// Central de skills da guilda. Roda a cada leitura do Grimório e faz, sem apagar nada que não tenha cópia:
//   1) Skills PESSOAIS (suas, em ~/.claude/skills ou ~/.codex/skills) são movidas para <base>/skills/<nome>/
//      e o lugar original vira um link (junção). Fica uma cópia só, versionada na base privada.
//   2) Se a skill é "universal" (✓ serve para as duas IAs), ganha link também na outra IA, sozinha.
//      Se é ⚠ (usa recursos de uma IA só), fica PENDENTE: só vira link na outra IA quando você aprova no Grimório.
//   3) Skills de plugin e as sincronizadas da conta NÃO são movidas (o plugin/conta reescreve a pasta);
//      continuam só listadas, e o compartilhamento delas é manual (botão do Grimório).
//   4) Atualiza <base>/skills/registro.json (estado de cada skill central por IA).
// Imprime JSON: { skills, acoes, central }. `--ler` só lê e classifica, sem mover nem linkar.
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.GUILDA_DIR || "__GUILDA_DIR__";
const CENTRAL = join(BASE, "skills");
const HOME = homedir();
const AI_DIR = { claude: join(HOME, ".claude", "skills"), codex: join(HOME, ".codex", "skills") };
const OUTRA = { claude: "codex", codex: "claude" };
const SOMENTE_LER = process.argv.includes("--ler");
const acoes = [];

const lower = (p) => (process.platform === "win32" ? p.toLowerCase() : p);
const existe = (p) => { try { lstatSync(p); return true; } catch { return false; } };
const ehLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };
const real = (p) => { try { return realpathSync(p); } catch { return null; } };
const naCentral = (p) => { const r = real(p); return Boolean(r) && lower(r + sep).startsWith(lower(resolve(CENTRAL) + sep)); };

function varrer() {
  return JSON.parse(execFileSync(process.execPath, [join(AQUI, "scan.mjs")], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));
}

// Tamanho total e quantidade de arquivos: confere a cópia antes de apagar o original.
function medir(dir) {
  let n = 0, bytes = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { const m = medir(p); n += m.n; bytes += m.bytes; }
    else if (e.isFile()) { n++; bytes += statSync(p).size; }
  }
  return { n, bytes };
}

function copiar(de, para) {
  mkdirSync(para, { recursive: true });
  for (const e of readdirSync(de, { withFileTypes: true })) {
    const a = join(de, e.name), b = join(para, e.name);
    if (e.isDirectory()) copiar(a, b);
    else if (e.isFile()) writeFileSync(b, readFileSync(a));
  }
}

// Mudou nos últimos 30 s? Pode estar sendo instalada agora: deixa para a próxima rodada.
function recente(dir) {
  try { return Date.now() - statSync(join(dir, "SKILL.md")).mtimeMs < 30000 || Date.now() - statSync(dir).mtimeMs < 30000; } catch { return true; }
}

function mover(dir, nome) {
  const dest = join(CENTRAL, nome);
  if (existe(dest)) throw new Error("já existe uma skill com esse nome na central");
  copiar(dir, dest);
  const a = medir(dir), b = medir(dest);
  if (a.n !== b.n || a.bytes !== b.bytes) { rmSync(dest, { recursive: true, force: true }); throw new Error("a cópia não bateu com o original; nada foi apagado"); }
  rmSync(dir, { recursive: true, force: true });
  try { symlinkSync(dest, dir, "junction"); }
  catch (e) { copiar(dest, dir); rmSync(dest, { recursive: true, force: true }); throw new Error(`sem permissão para criar o link (${e.message}); skill mantida no lugar`); }
}

function ligar(nome, ai) {
  const link = join(AI_DIR[ai], nome);
  if (existe(link)) return false;
  mkdirSync(AI_DIR[ai], { recursive: true });
  symlinkSync(join(CENTRAL, nome), link, "junction");
  return true;
}

let registroAntigo = { desativadas: {} };
try { registroAntigo = JSON.parse(readFileSync(join(CENTRAL, "registro.json"), "utf8")); } catch {}
const desativada = (nome, ai) => (registroAntigo.desativadas?.[nome] ?? []).includes(ai);

if (!SOMENTE_LER) {
  mkdirSync(CENTRAL, { recursive: true });
  // 1 e 2: move as pessoais para a central e compartilha as universais.
  for (const s of varrer()) {
    if (s.origem !== "pessoal" || !(s.ai === "claude" || s.ai === "codex")) continue;
    const dir = dirname(s.path), nome = basename(dir);
    if (!/^[\w.-]+$/.test(nome) || ehLink(dir) || recente(dir)) continue;
    try {
      mover(dir, nome);
      acoes.push(`${nome}: movida para a central`);
    } catch (e) { acoes.push(`${nome}: não movida (${e.message})`); }
  }
  // 2: skills centrais universais ganham link na IA que ainda não as tem.
  for (const s of varrer()) {
    if (!naCentral(dirname(s.path)) || s.portabilidade !== "universal") continue;
    const nome = basename(real(dirname(s.path)));
    for (const ai of ["claude", "codex"]) {
      if (desativada(nome, ai)) continue;
      try { if (ligar(nome, ai)) acoes.push(`${nome}: compartilhada com ${ai === "claude" ? "Claude" : "Codex"}`); } catch (e) { acoes.push(`${nome}: não compartilhada com ${ai} (${e.message})`); }
    }
  }
}

// Leitura final, já anotada com central/pendente.
const lista = varrer();
const grupos = new Map();
for (const s of lista) {
  s.central = naCentral(dirname(s.path));
  if (s.central) { if (!grupos.has(s.name)) grupos.set(s.name, new Set()); grupos.get(s.name).add(s.ai); }
}
for (const s of lista) {
  const ais = grupos.get(s.name);
  const falta = s.central && ais ? ["claude", "codex"].find((ai) => !ais.has(ai) && !desativada(basename(dirname(s.path)), ai)) : null;
  s.pendente = falta ?? "";
}

// 4: registro (só reescreve se mudou, para não gerar ruído no Git).
if (!SOMENTE_LER && existsSync(CENTRAL)) {
  const skills = [...grupos.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([nome, ais]) => {
    const ref = lista.find((s) => s.central && s.name === nome);
    const estado = (ai) => (ais.has(ai) ? "ativa" : desativada(nome, ai) ? "desativada" : "pendente");
    return { nome, portabilidade: ref?.portabilidade ?? "universal", sinais: ref?.sinais ?? [], claude: estado("claude"), codex: estado("codex") };
  });
  const novo = { desativadas: registroAntigo.desativadas ?? {}, skills };
  const antigo = JSON.stringify({ desativadas: registroAntigo.desativadas ?? {}, skills: registroAntigo.skills ?? [] });
  if (JSON.stringify(novo) !== antigo) writeFileSync(join(CENTRAL, "registro.json"), JSON.stringify(novo, null, 2) + "\n");
}

process.stdout.write(JSON.stringify({ skills: lista, acoes, central: CENTRAL }));
