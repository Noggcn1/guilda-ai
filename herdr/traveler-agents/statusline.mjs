#!/usr/bin/env node
// Claude Code statusLine: grava, para o cartão do herói do traveler-agents,
// o consumo semanal (HP), o disponível na janela de 5 horas (SP), quando cada
// janela renova, o nome da sessão e o modelo. Não imprime nada. Não lê credenciais.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const text = (v, max) => {
  if (typeof v !== "string") return null;
  const s = v.replace(new RegExp("[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]", "g"), "").replace(/\s+/g, " ").trim();
  return s === "" ? null : [...s].slice(0, max).join("");
};
const pct = (v) => (typeof v === "number" && v >= 0 && v <= 100 ? v : null);
const epoch = (v) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : null);

function tokensOf(cw) {
  const n = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
  const i = n(cw?.total_input_tokens), o = n(cw?.total_output_tokens);
  return i === null && o === null ? null : Math.round((i ?? 0) + (o ?? 0));
}

function main() {
  const id = process.env.HC_TERMINAL_ID ?? "";
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id)) return;

  let raw;
  try {
    raw = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    return;
  }

  const five = raw?.rate_limits?.five_hour;
  const week = raw?.rate_limits?.seven_day;
  const fiveUsed = pct(five?.used_percentage);
  const weekUsed = pct(week?.used_percentage);
  const context = pct(raw?.context_window?.remaining_percentage);
  const data = {
    updatedAt: Math.floor(Date.now() / 1000),
    contextRemainingPct: context === null ? null : Math.round(context),
    // Sem five_hour mas com seven_day = janela de 5h nova, ainda sem uso.
    fiveHourRemainingPct: fiveUsed === null ? (weekUsed === null ? null : 100) : Math.round(100 - fiveUsed),
    fiveHourResetsAt: epoch(five?.resets_at),
    weeklyUsedPct: weekUsed === null ? null : Math.round(weekUsed),
    weeklyResetsAt: epoch(week?.resets_at),
    sessionName: text(raw?.session_name, 80),
    sessionId: typeof raw?.session_id === "string" && /^[0-9a-f-]{36}$/i.test(raw.session_id) ? raw.session_id : null,
    model: text(raw?.model?.display_name, 40),
    effort: text(raw?.effort?.level, 40),
    // Total de tokens desta sessão (entrada + saída), para o rodapé do cartão.
    tokens: tokensOf(raw?.context_window),
  };

  const dir = process.env.TRAVELER_CACHE_DIR
    || join(homedir(), ".config/herdr-app/data/traveler/sessions");
  mkdirSync(dir, { recursive: true });
  const tmp = join(dir, `.${id}.${process.pid}.tmp`);
  writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 });
  renameSync(tmp, join(dir, `${id}.json`));
}

try {
  main();
} catch {
  // A status line nunca deve atrapalhar a sessão.
}
