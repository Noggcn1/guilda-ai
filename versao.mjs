import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const hash = texto => createHash("sha256").update(texto.replaceAll("\r\n", "\n")).digest("hex");
export function registrar(base, skill, remoto, novo) {
  const meta = join(base, ".guilda-versao.json");
  const modelo = readFileSync(join(skill, "template", "AGENTS.md"), "utf8").replace("__BASE_REMOTO__", remoto);
  const destino = join(base, "AGENTS.md");
  if (novo) writeFileSync(destino, modelo);
  const anterior = existsSync(meta) ? JSON.parse(readFileSync(meta)) : {};
  const entregue = hash(readFileSync(destino, "utf8")) === hash(modelo);
  writeFileSync(meta, JSON.stringify({
    versao: readFileSync(join(skill, "VERSION"), "utf8").trim(),
    remoto, hash: entregue ? hash(modelo) : anterior.hash || null
  }, null, 2) + "\n");
}
