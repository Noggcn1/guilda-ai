#!/usr/bin/env node
// Claude Code statusLine: grava, para o cartão do herói do traveler-agents,
// o consumo semanal (HP), o disponível na janela de 5 horas (SP), quando cada
// janela renova, o nome da sessão, o modelo, os tokens da sessão e quanto % da janela
// de 5h e da semana esta sessão já gastou. Imprime uma linha curta com esse gasto
// (aparece no fim de cada resposta do Claude). Não lê credenciais.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const text = (v, max) => {
  if (typeof v !== "string") return null;
  const s = v.replace(new RegExp("[\u0000-\u001f\u007f-\u009f  ‪-‮⁦-⁩]", "g"), "").replace(/\s+/g, " ").trim();
  return s === "" ? null : [...s].slice(0, max).join("");
};
const pct = (v) => (typeof v === "number" && v >= 0 && v <= 100 ? v : null);
const epoch = (v) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : null);

function tokensOf(cw) {
  const n = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
  const i = n(cw?.total_input_tokens), o = n(cw?.total_output_tokens);
  return i === null && o === null ? null : Math.round((i ?? 0) + (o ?? 0));
}

function fmtTokens(n) {
  if (n < 1000) return String(n);
  if (n < 1e6) return `${(n / 1000).toFixed(1).replace(".", ",")} mil`;
  return `${(n / 1e6).toFixed(2).replace(".", ",")} mi`;
}

const round1 = (v) => Math.round(v * 10) / 10;
const fmtPct = (v) => String(round1(v)).replace(".", ",");

// Quanto da janela (5h ou semana) esta sessão gastou: soma as subidas do "% usado" entre uma
// chamada e outra; se a janela renovou, o uso novo conta desde zero.
function acumular(prev, used, resetsAt) {
  const acc = prev?.acc ?? 0;
  if (used === null) return { acc, used: prev?.used ?? null, resetsAt: prev?.resetsAt ?? null };
  let delta = 0;
  if (prev && prev.used !== null && prev.resetsAt === resetsAt) delta = Math.max(0, used - prev.used);
  else if (prev && prev.resetsAt !== resetsAt) delta = used; // janela nova
  return { acc: acc + delta, used, resetsAt };
}

function main() {
  let raw;
  try {
    raw = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    return;
  }

  const dir = process.env.TRAVELER_CACHE_DIR
    || join(homedir(), ".config/herdr-app/data/traveler/sessions");
  mkdirSync(dir, { recursive: true });

  const five = raw?.rate_limits?.five_hour;
  const week = raw?.rate_limits?.seven_day;
  const fiveUsed = pct(five?.used_percentage);
  const weekUsed = pct(week?.used_percentage);
  const context = pct(raw?.context_window?.remaining_percentage);
  const sessionId = typeof raw?.session_id === "string" && /^[0-9a-f-]{36}$/i.test(raw.session_id) ? raw.session_id : null;
  const tokens = tokensOf(raw?.context_window);

  // Gasto desta sessão, guardado por sessão (vale também fora do HERDR).
  let uso = null;
  if (sessionId) {
    const f = join(dir, `uso-${sessionId}.json`);
    let prev = null;
    try { prev = JSON.parse(readFileSync(f, "utf8")); } catch {}
    uso = {
      five: acumular(prev?.five, fiveUsed, epoch(five?.resets_at)),
      week: acumular(prev?.week, weekUsed, epoch(week?.resets_at)),
    };
    try { writeFileSync(f, JSON.stringify(uso), { mode: 0o600 }); } catch {}
  }

  // Linha mostrada pelo Claude no fim de cada resposta.
  const partes = [];
  if (tokens !== null) partes.push(`🪙 ${fmtTokens(tokens)} tokens`);
  if (uso) partes.push(`sessão gastou ${fmtPct(uso.five.acc)}% da janela de 5h e ${fmtPct(uso.week.acc)}% da semana`);
  if (context !== null) partes.push(`contexto livre ${Math.round(context)}%`);
  if (partes.length) process.stdout.write(partes.join(" · "));

  const id = process.env.HC_TERMINAL_ID ?? "";
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id)) return;
  const data = {
    updatedAt: Math.floor(Date.now() / 1000),
    contextRemainingPct: context === null ? null : Math.round(context),
    // Sem five_hour mas com seven_day = janela de 5h nova, ainda sem uso.
    fiveHourRemainingPct: fiveUsed === null ? (weekUsed === null ? null : 100) : Math.round(100 - fiveUsed),
    fiveHourResetsAt: epoch(five?.resets_at),
    weeklyUsedPct: weekUsed === null ? null : Math.round(weekUsed),
    weeklyResetsAt: epoch(week?.resets_at),
    sessionName: text(raw?.session_name, 80),
    sessionId,
    model: text(raw?.model?.display_name, 40),
    effort: text(raw?.effort?.level, 40),
    // Total de tokens desta sessão (entrada + saída) e o % que ela gastou das janelas.
    tokens,
    sessionFivePct: uso ? round1(uso.five.acc) : null,
    sessionWeekPct: uso ? round1(uso.week.acc) : null,
  };
  const tmp = join(dir, `.${id}.${process.pid}.tmp`);
  writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 });
  renameSync(tmp, join(dir, `${id}.json`));
}

try {
  main();
} catch {
  // A status line nunca deve atrapalhar a sessão.
}
