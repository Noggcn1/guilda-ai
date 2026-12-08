#!/usr/bin/env node
// Central de skills da guilda. Roda a cada leitura do Grimório e faz, sem apagar nada que não tenha cópia:
//   1) Skills PESSOAIS (suas, em ~/.claude/skills ou ~/.codex/skills) são movidas para <base>/skills/<nome>/
//      e o lugar original vira um link (junção). Fica uma cópia só, versionada na base privada.
//   2) Se a skill é "universal" (✓ serve para as duas IAs), ganha link também na outra IA, sozinha.
//      Se é ⚠ (usa recursos de uma IA só), fica PENDENTE: só vira link na outra IA quando você aprova no Grimório.
//   3) Skills de plugin e as sincronizadas da conta NÃO são movidas (o plugin/conta reescreve a pasta);
//      continuam só listadas, e o compartilhamento delas é manual (botão do Grimório).
//   4) Atualiza <base>/skills/registro.json (estado de cada skill central por IA).
// Tudo isso é OPCIONAL e vale por máquina: com a central automática desligada (o padrão), o Grimório só lista o
// que a pessoa já tem (skills e plugins de cada IA) e não move nem liga nada sozinho. Liga/desliga: `--auto on|off`
// (preferência em <herdr>/data/skills-menu/preferencias.json, fora da base: não vai para outras máquinas).
// Imprime JSON: { skills, acoes, central, automatico }. `--ler` só lê e classifica, sem mover nem linkar.
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmdirSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import { homedir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { folhaDe, lerUso } from "./uso.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.GUILDA_DIR || "__GUILDA_DIR__";
const CENTRAL = join(BASE, "skills");
const HOME = homedir();
const AI_DIR = { claude: join(HOME, ".claude", "skills"), codex: join(HOME, ".codex", "skills") };
const AIS = Object.keys(AI_DIR);
const REGISTRO = join(CENTRAL, "registro.json");
const SOMENTE_LER = process.argv.includes("--ler");
const PREFS = join(AQUI, "..", "..", "data", "skills-menu", "preferencias.json");
function lerPrefs() { try { return JSON.parse(readFileSync(PREFS, "utf8")) ?? {}; } catch { return {}; } }
let AUTO = lerPrefs().centralAutomatica === true;
const acoes = [];
const VISTAS = join(dirname(PREFS), "vistas.json");

// Folha de cada skill (regras/skills-uso.md) e, para skill nova (fora das de plugin), sugestão do Jev em segundo
// plano. Na primeira execução só grava a lista das já vistas: as existentes ficam para o lote do Grimório.
function folhas(lista) {
  const uso = lerUso(BASE);
  for (const s of lista) { s.uso = uso[s.name] ?? null; s.folha = folhaDe(s.uso); }
  if (SOMENTE_LER) return;
  let vistas = null;
  try { vistas = new Set(JSON.parse(readFileSync(VISTAS, "utf8"))); } catch {}
  const nomes = [...new Set(lista.map((s) => s.name))];
  if (vistas) {
    const novas = [...new Set(lista.filter((s) => !vistas.has(s.name) && s.origem !== "plugin" && !s.uso && /^[\w.:-]+$/.test(s.name)).map((s) => s.name))];
    if (novas.length) {
      try {
        spawn(process.execPath, [join(AQUI, "uso.mjs"), "sugerir", ...novas], { detached: true, stdio: "ignore", windowsHide: true }).unref();
        for (const n of novas) acoes.push(`🔮 Jev sugerindo o uso de ${n}`);
      } catch {}
    }
    if (nomes.every((n) => vistas.has(n))) return;
  }
  mkdirSync(dirname(VISTAS), { recursive: true });
  writeFileSync(VISTAS, JSON.stringify([...new Set([...(vistas ?? []), ...nomes])].sort()) + "\n");
}

const lower = (p) => (process.platform === "win32" ? p.toLowerCase() : p);
const existe = (p) => { try { lstatSync(p); return true; } catch { return false; } };
const ehLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };
const real = (p) => { try { return realpathSync(p); } catch { return null; } };
const naCentral = (p) => { const r = real(p); return Boolean(r) && lower(r + sep).startsWith(lower(resolve(CENTRAL) + sep)); };

function varrer(central = false) {
  const args = [join(AQUI, "scan.mjs")];
  if (central) args.push(CENTRAL);
  return JSON.parse(execFileSync(process.execPath, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));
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

function linkDaCentral(link, pasta) {
  return ehLink(link) && lower(real(link) ?? "") === lower(real(pasta) ?? pasta);
}

function desligar(nome, ai) {
  const pasta = join(CENTRAL, nome);
  const link = join(AI_DIR[ai], nome);
  if (!existe(link)) return;
  if (!linkDaCentral(link, pasta)) throw new Error("o caminho da IA está ocupado por outra instalação");
  const outra = AIS.find((alvo) => alvo !== ai);
  const outroLink = join(AI_DIR[outra], nome);
  if (linkDaCentral(outroLink, pasta)) {
    const destino = readlinkSync(outroLink);
    if (lower(resolve(dirname(outroLink), destino)) !== lower(resolve(pasta))) {
      unlinkSync(outroLink);
      try { ligar(nome, outra); }
      catch (e) { symlinkSync(destino, outroLink, "junction"); throw e; }
    }
  }
  unlinkSync(link);
}

function salvar(registro) {
  const temp = `${REGISTRO}.${process.pid}.tmp`;
  try {
    writeFileSync(temp, JSON.stringify(registro, null, 2) + "\n");
    renameSync(temp, REGISTRO);
  } finally { if (existe(temp)) unlinkSync(temp); }
}

function lerRegistro() {
  try { return JSON.parse(readFileSync(REGISTRO, "utf8")); }
  catch (e) { if (e.code !== "ENOENT") throw e; return {}; }
}

function sincronizar(desativada) {
  // 1 e 2: move as pessoais para a central e compartilha as universais.
  for (const s of varrer()) {
    if (s.origem !== "pessoal" || !(s.ai === "claude" || s.ai === "codex")) continue;
    const dir = dirname(s.path), nome = basename(dir);
    if (!/^[\w.-]+$/.test(nome) || desativada(nome, s.ai) || ehLink(dir) || recente(dir)) continue;
    try {
      mover(dir, nome);
      acoes.push(`${nome}: movida para a central`);
    } catch (e) { acoes.push(`${nome}: não movida (${e.message})`); }
  }
  // 2: skills centrais universais ganham link na IA que ainda não as tem.
  for (const s of varrer()) {
    if (!naCentral(dirname(s.path)) || s.portabilidade !== "universal") continue;
    const nome = basename(real(dirname(s.path)));
    for (const ai of AIS) {
      if (desativada(nome, ai)) continue;
      try { if (ligar(nome, ai)) acoes.push(`${nome}: compartilhada com ${ai === "claude" ? "Claude" : "Codex"}`); } catch (e) { acoes.push(`${nome}: não compartilhada com ${ai} (${e.message})`); }
    }
  }
}

function executar() {
  const registro = lerRegistro();
  const desativadas = Object.assign(Object.create(null), registro.desativadas);
  const desativada = (nome, ai) => (desativadas[nome] ?? []).includes(ai);
  const [acao, nome, ai] = process.argv.slice(2);
  let desfazer;
  try {
    if (!SOMENTE_LER && acao === "--auto") {
      AUTO = nome === "on";
      mkdirSync(dirname(PREFS), { recursive: true });
      writeFileSync(PREFS, JSON.stringify({ ...lerPrefs(), centralAutomatica: AUTO }, null, 2) + "\n");
      acoes.push(AUTO ? "Central automática ligada nesta máquina" : "Central automática desligada: nada é movido nem ligado sozinho");
      if (AUTO) sincronizar(desativada);
    } else if (!SOMENTE_LER && acao) {
      if (!["--desativar", "--reativar"].includes(acao) || !AIS.includes(ai) || !/^[\w-][\w.-]*$/.test(nome ?? "")) {
        throw new Error("ação, nome ou IA inválida");
      }
      const pasta = join(CENTRAL, nome);
      if (!naCentral(pasta) || ehLink(pasta) || !existsSync(join(pasta, "SKILL.md"))) throw new Error("skill fora da central");
      const link = join(AI_DIR[ai], nome);
      if (acao === "--desativar") {
        const tinhaLink = linkDaCentral(link, pasta);
        desligar(nome, ai);
        if (tinhaLink) desfazer = () => ligar(nome, ai);
        desativadas[nome] = AIS.filter((alvo) => alvo === ai || desativada(nome, alvo));
      } else {
        if (!desativada(nome, ai)) throw new Error("a skill não está desativada nessa IA");
        if (existe(link) && !linkDaCentral(link, pasta)) throw new Error("o caminho da IA está ocupado por outra instalação");
        if (ligar(nome, ai)) desfazer = () => desligar(nome, ai);
        const restantes = desativadas[nome].filter((alvo) => alvo !== ai);
        if (restantes.length) desativadas[nome] = restantes;
        else delete desativadas[nome];
      }
      acoes.push(`${nome}: ${acao === "--desativar" ? "desativada" : "reativada"} no ${ai === "codex" ? "Codex" : "Claude"}`);
    } else if (!SOMENTE_LER) {
      for (const [nome, alvos] of Object.entries(desativadas)) {
        if (!/^[\w-][\w.-]*$/.test(nome)) continue;
        for (const ai of AIS.filter((alvo) => alvos.includes(alvo))) {
          if (linkDaCentral(join(AI_DIR[ai], nome), join(CENTRAL, nome))) desligar(nome, ai);
        }
      }
      if (AUTO) sincronizar(desativada);
    }

    const encontrados = varrer(true);
    const lista = encontrados.filter((s) => !s.catalogo);
    const skills = encontrados.filter((s) => s.catalogo && !ehLink(dirname(s.path))).map((ref) => {
      const pasta = dirname(ref.path);
      const nome = basename(pasta);
      const estado = {};
      for (const ai of AIS) {
        const link = join(AI_DIR[ai], nome);
        const instalada = lista.find((s) => s.ai === ai && s.origem === "pessoal" && lower(dirname(s.path)) === lower(link) && linkDaCentral(link, pasta));
        estado[ai] = instalada ? "ativa" : desativada(nome, ai) ? "desativada" : "pendente";
        const dados = { central: true, nomeCentral: nome, pendente: "" };
        if (instalada) Object.assign(instalada, dados, { estado: estado[ai] });
        else if (estado[ai] === "desativada") {
          const { catalogo, ...skill } = ref;
          lista.push({ ...skill, ...dados, ai, estado: estado[ai], shared: false });
        }
      }
      for (const s of lista.filter((s) => s.nomeCentral === nome && s.estado === "ativa")) {
        s.pendente = AIS.find((ai) => estado[ai] === "pendente") ?? "";
      }
      return { nome, portabilidade: ref.portabilidade, sinais: ref.sinais, ...estado };
    }).sort((a, b) => a.nome.localeCompare(b.nome));
    folhas(lista);
    const novo = { desativadas, skills };
    const antigo = { desativadas: registro.desativadas ?? {}, skills: registro.skills ?? [] };
    if (!SOMENTE_LER && JSON.stringify(novo) !== JSON.stringify(antigo)) salvar(novo);
    process.stdout.write(JSON.stringify({ skills: lista, acoes, central: CENTRAL, automatico: AUTO }));
  } catch (e) {
    desfazer?.();
    throw e;
  }
}

try {
  if (SOMENTE_LER) executar();
  else {
    mkdirSync(CENTRAL, { recursive: true });
    const trava = `${REGISTRO}.lock`;
    mkdirSync(trava);
    try { executar(); } finally { rmdirSync(trava); }
  }
} catch (e) {
  process.stdout.write(JSON.stringify({ error: e.message }));
  process.exitCode = 1;
}
