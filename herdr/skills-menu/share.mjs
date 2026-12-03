#!/usr/bin/env node
// Compartilha uma skill com outra IA.
//   node share.mjs <caminho do SKILL.md> <claude|codex>
// Cria ~/.claude/skills/<pasta> ou ~/.codex/skills/<pasta>:
//   - skill pessoal (fora de plugins): junção/link para a pasta original, então os dois lados
//     enxergam sempre a mesma versão; se o sistema não permitir, copia a pasta;
//   - skill de plugin ou sincronizada: copia a pasta (o original pode mudar de lugar nas atualizações).
// Nunca sobrescreve: se o destino já existe, falha. Só aceita skills dentro de ~/.claude, ~/.codex ou ~/.agents.
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";

const HOME = homedir();
const ROOTS = [".claude", ".codex", ".agents"].map((d) => resolve(join(HOME, d)) + sep);

// Cópia manual (cpSync derruba o Node no Windows em alguns casos).
function copiar(de, para) {
  mkdirSync(para, { recursive: true });
  for (const e of readdirSync(de, { withFileTypes: true })) {
    const a = join(de, e.name), b = join(para, e.name);
    if (e.isDirectory()) copiar(a, b);
    else if (e.isFile()) writeFileSync(b, readFileSync(a));
  }
}

try {
  const [arquivo, alvo] = process.argv.slice(2);
  if (!arquivo || !["claude", "codex"].includes(alvo)) throw new Error("uso: share.mjs <SKILL.md> <claude|codex>");
  const file = resolve(arquivo);
  if (basename(file) !== "SKILL.md" || !existsSync(file)) throw new Error("não é um SKILL.md");
  if (!ROOTS.some((r) => file.startsWith(r))) throw new Error("skill fora das pastas das IAs");
  const origem = dirname(file);
  const nome = basename(origem);
  if (!/^[\w.-]+$/.test(nome)) throw new Error("nome de pasta inválido");
  const destino = join(HOME, alvo === "claude" ? ".claude" : ".codex", "skills", nome);
  if (resolve(destino) === origem) throw new Error("a skill já está nessa IA");
  if (existsSync(destino) || (() => { try { lstatSync(destino); return true; } catch { return false; } })()) throw new Error(`já existe: ${destino}`);
  mkdirSync(dirname(destino), { recursive: true });

  const pessoal = /[\\/]\.(claude|codex|agents)[\\/]skills[\\/][^\\/]+$/.test(origem) && !/[\\/]synced[\\/]/.test(origem);
  let modo = "copia";
  if (pessoal) {
    try { symlinkSync(realpathSync(origem), destino, "junction"); modo = "link"; } catch { /* sem permissão: copia */ }
  }
  if (modo === "copia") copiar(origem, destino);
  process.stdout.write(JSON.stringify({ ok: true, modo, destino }));
} catch (e) {
  process.stdout.write(JSON.stringify({ ok: false, error: String(e.message ?? e) }));
  process.exitCode = 1;
}
