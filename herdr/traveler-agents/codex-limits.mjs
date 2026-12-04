#!/usr/bin/env node
// Limites do Codex para as barras HP/SP do cartão (o Codex não tem statusLine como o Claude).
// Lê o último "rate_limits" dos arquivos de sessão em ~/.codex/sessions e imprime JSON:
// { updatedAt, hp, sp, hpReset, spReset }  (updatedAt/reset em segundos; hp/sp = % disponível)
//   HP = semana (janela secundária, 7 dias) · SP = janela de 5 horas (primária)
import { readdirSync, readFileSync, statSync, openSync, readSync, closeSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const ROOT = join(homedir(), ".codex", "sessions");

function walk(dir, out) {
  let entries = [];
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith(".jsonl")) { try { out.push({ p, m: statSync(p).mtimeMs, s: statSync(p).size }); } catch {} }
  }
}

function tail(path, size, max) {
  const len = Math.min(size, max);
  const fd = openSync(path, "r");
  try {
    const buf = Buffer.alloc(len);
    readSync(fd, buf, 0, len, size - len);
    return buf.toString("utf8");
  } finally { closeSync(fd); }
}

const pct = (v) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : null);
const files = [];
walk(ROOT, files);
files.sort((a, b) => b.m - a.m);

// O Codex mexe na data de arquivos de sessões antigas, então a data do arquivo não diz qual tem o
// limite mais novo: lê o último rate_limits de cada sessão recente e fica com o de horário mais novo.
let result = null;
for (const f of files.slice(0, 20)) {
  const lines = tail(f.p, f.s, 2_000_000).split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (!line.includes('"rate_limits"') || !line.includes('"primary"')) continue;
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    const rl = o?.payload?.rate_limits ?? o?.rate_limits;
    if (!rl?.primary && !rl?.secondary) continue;
    const at = Date.parse(o.timestamp);
    const updatedAt = Number.isFinite(at) ? Math.floor(at / 1000) : Math.floor(f.m / 1000);
    if (!result || updatedAt > result.updatedAt) {
      const used = (w) => (w && typeof w.used_percent === "number" ? 100 - w.used_percent : null);
      result = {
        updatedAt,
        hp: pct(used(rl.secondary)),
        sp: pct(used(rl.primary)),
        hpReset: rl.secondary?.resets_at ?? null,
        spReset: rl.primary?.resets_at ?? null,
      };
    }
    break; // só o último de cada arquivo
  }
}
// Modelo e nível da sessão mais recente (último turn_context) e os modelos que o Codex oferece.
let atual = null;
for (const f of files.slice(0, 5)) {
  const lines = tail(f.p, f.s, 2_000_000).split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].includes('"turn_context"')) continue;
    let o;
    try { o = JSON.parse(lines[i]); } catch { continue; }
    const p = o?.payload ?? {};
    const at = Date.parse(o.timestamp) || f.m;
    const effort = p.effort ?? p.reasoning_effort ?? p.model_reasoning_effort ?? null;
    if (!atual || at > atual.at) {
      // Total de tokens desta sessão: o último token_count do mesmo arquivo.
      let tokens = null;
      for (let k = lines.length - 1; k >= 0 && tokens === null; k--) {
        if (!lines[k].includes('"token_count"')) continue;
        try { const v = JSON.parse(lines[k])?.payload?.info?.total_token_usage?.total_tokens; if (typeof v === "number") tokens = v; } catch {}
      }
      // Quanto % das janelas esta sessão gastou: soma as subidas do "% usado" ao longo do arquivo
      // (janela que renovou conta desde zero).
      const gasto = { five: { acc: 0, used: null, reset: null }, week: { acc: 0, used: null, reset: null } };
      for (const ln of lines) {
        if (!ln.includes('"rate_limits"')) continue;
        let r;
        try { r = JSON.parse(ln)?.payload?.rate_limits; } catch { continue; }
        for (const [k, w] of [["five", r?.primary], ["week", r?.secondary]]) {
          if (typeof w?.used_percent !== "number") continue;
          const g = gasto[k];
          if (g.used !== null) g.acc += g.reset === w.resets_at ? Math.max(0, w.used_percent - g.used) : w.used_percent;
          g.used = w.used_percent; g.reset = w.resets_at;
        }
      }
      const r1 = (v) => Math.round(v * 10) / 10;
      atual = { at, model: typeof p.model === "string" ? p.model : null, effort: typeof effort === "string" ? effort : null, tokens, sessionFivePct: r1(gasto.five.acc), sessionWeekPct: r1(gasto.week.acc) };
    }
    break;
  }
}
let models = [];
try {
  const cache = JSON.parse(readFileSync(join(homedir(), ".codex", "models_cache.json"), "utf8"));
  models = (cache.models ?? []).filter((m) => m.visibility === "list" && typeof m.slug === "string").map((m) => m.slug);
} catch {}
// Sem o cache (o Codex só cria models_cache.json depois do login e da primeira conversa), usa ao menos o
// modelo padrão do config.toml e o da sessão mais recente, para o cartão não ficar sem nada.
let configToml = "";
try { configToml = readFileSync(join(homedir(), ".codex", "config.toml"), "utf8"); } catch {}
// Só o trecho antes da primeira [seção]: as chaves de topo valem para o Codex, as de seção não.
const topo = configToml.split(/\r?\n\s*\[/)[0];
const chave = (k) => topo.match(new RegExp(`^\\s*${k}\\s*=\\s*"([^"]+)"`, "m"))?.[1] ?? null;
if (!models.length) {
  const extra = new Set();
  if (chave("model")) extra.add(chave("model"));
  if (atual?.model) extra.add(atual.model);
  models = [...extra];
}
if (!result && !atual) {
  // Máquina sem sessão gravada: o cartão precisa de um resultado válido (updatedAt numérico) para mostrar o
  // seletor. Modelo e nível padrão: config.toml; sem model, o primeiro da lista; sem effort, o padrão do modelo.
  const model = chave("model") ?? models[0] ?? null;
  let effort = chave("model_reasoning_effort");
  if (!effort && model) {
    try {
      const cache = JSON.parse(readFileSync(join(homedir(), ".codex", "models_cache.json"), "utf8"));
      effort = (cache.models ?? []).find((m) => m.slug === model)?.default_reasoning_level ?? null;
    } catch {}
  }
  result = { updatedAt: Math.floor(Date.now() / 1000), hp: null, sp: null, model, effort, tokens: null, sessionFivePct: null, sessionWeekPct: null, models };
}
else if (result) Object.assign(result, { model: atual?.model ?? null, effort: atual?.effort ?? null, tokens: atual?.tokens ?? null, sessionFivePct: atual?.sessionFivePct ?? null, sessionWeekPct: atual?.sessionWeekPct ?? null, models });
else if (atual) result = { updatedAt: Math.floor(atual.at / 1000), hp: null, sp: null, model: atual.model, effort: atual.effort, tokens: atual.tokens, sessionFivePct: atual.sessionFivePct, sessionWeekPct: atual.sessionWeekPct, models };
process.stdout.write(JSON.stringify(result));
