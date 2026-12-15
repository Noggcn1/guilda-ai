import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("..", import.meta.url));
const base = mkdtempSync(join(tmpdir(), "guilda-"));
const run = (...args) => spawnSync(process.execPath, args, { cwd, encoding: "utf8",
  env: { ...process.env, GUILDA_DIR: base, HOME: base, USERPROFILE: base } });
const board = (...args) => JSON.parse(run("herdr/guild-menu/board.mjs", ...args).stdout);

test("aprovação, bloqueio do Jev e conclusão", () => {
  const { file } = board("add", "Exemplo", "task");
  const path = join(base, "tarefas", "pendentes", file);
  assert.match(board("move", file, "concluidas").error, /agente e ## Resultado/);
  const fase = v => board("set", file, "fase", v);
  assert.equal(fase("aprovacao").ok, false);
  const texto = readFileSync(path, "utf8").replace("agente:", "agente: codex\njev: nao");
  writeFileSync(path, texto + "\n## Plano\n\n## Outro\nTeste");
  assert.equal(fase("aprovacao").ok, false);
  writeFileSync(path, texto + "Entregue\n## Plano\nRevisar e testar.");
  assert.equal(board("jev", file, "--comparar").jev, null);
  assert.equal(board("candidatas", file).origem, "local");
  assert.equal(fase("aprovacao").ok, true);
  assert.equal(fase("execucao").ok, false);
  assert.equal(board("aprovar", file).ok, true);
  assert.equal(fase("executando").ok, true);
  assert.equal(board("move", file, "concluidas").ok, true);
  assert.doesNotMatch(readFileSync(join(base,"tarefas","concluidas",file),"utf8"), /fase: executando/);
});

test("instalação e documentação preservam edições", () => {
  const install = run("install.mjs", "--base", base, "--sem-herdr", "--sem-ligar", "--sem-skills-extras");
  assert.equal(install.status, 0, install.stderr);
  const pasta = join(base, "demo");
  mkdirSync(pasta);
  const adopt = (...args) => run("adopt.mjs", "--pasta", pasta, "--base", base, "--nome", "demo", ...args);
  assert.equal(adopt("--docs", "completo").status, 0);
  assert.equal(readdirSync(join(pasta,"docs")).length, 9);
  assert.equal(adopt("--verificar").status, 1);
  const guia = join(pasta, "docs", "guia.md");
  writeFileSync(guia, "Meu guia");
  assert.equal(adopt("--docs", "guia").status, 0);
  assert.equal(adopt("--verificar").status, 0);
  assert.equal(readFileSync(guia,"utf8"), "Meu guia");
});
