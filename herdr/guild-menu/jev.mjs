// Chamada ao Jev (skill jev-openrouter, de quem a tiver instalada): acha a skill, a chave e o Python e manda um
// pedido de julgamento estruturado (choice / noul / score). Usado pelo board.mjs (estrelas e skills da missão) e
// pelo skills-menu/uso.mjs (folha amarela). Sem a skill, a chave ou a rede, lança erro.
import { existsSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { spawnSync } from "node:child_process";

const config = join(homedir(), ".config", "guilda-ai");
const consent = join(config, "jev.txt");
export const configurado = () => existsSync(consent);
export function consentir(valor) {
  if (!["sim", "nao"].includes(valor)) throw new Error("Use consentimento sim ou nao");
  mkdirSync(config, { recursive: true });
  writeFileSync(consent, valor);
  return { jev: valor };
}
let cache = null;
function preparar(root) {
  if (cache) return cache;
  const skill = [join(root, "skills", "jev-openrouter"), join(homedir(), ".claude", "skills", "jev-openrouter"), join(homedir(), ".codex", "skills", "jev-openrouter")]
    .find((d) => existsSync(join(d, "scripts", "jev_decide.py")));
  if (!skill) throw new Error("skill jev-openrouter não instalada");
  const env = { ...process.env };
  // O HERDR pode ter aberto antes de a chave ser criada: no Windows, lê a variável do usuário direto do registro.
  if (!env.OPENROUTER_API_KEY && process.platform === "win32") {
    const r = spawnSync("reg", ["query", "HKCU\\Environment", "/v", "OPENROUTER_API_KEY"], { encoding: "utf8" });
    const m = r.stdout?.match(/OPENROUTER_API_KEY\s+REG_\w+\s+(.+?)\s*$/m);
    if (m) env.OPENROUTER_API_KEY = m[1];
  }
  if (!env.OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY não definida");
  const py = ["python3", "python", "py"].find((p) => spawnSync(p, ["-c", "import sys; print(sys.version_info[0])"], { encoding: "utf8" }).stdout?.trim() === "3");
  if (!py) throw new Error("Python 3 não encontrado");
  return (cache = { script: join(skill, "scripts", "jev_decide.py"), env, py });
}

// pedido = { state, questions }; devolve a resposta inteira do Jev (answers, model, usage).
export function chamarJev(pedido, { root, timeout = 40 } = {}) {
  if (!existsSync(consent) || readFileSync(consent, "utf8").trim() !== "sim")
    throw new Error("Jev desligado. Consulte o manual antes de consentir.");
  const { script, env, py } = preparar(root);
  // A API recusa emoji ("invalid Unicode text"): tira os de apresentação emoji, o seletor de variação e o ZWJ.
  const input = JSON.stringify(pedido).replace(new RegExp(`[\\p{Emoji_Presentation}${String.fromCharCode(0xfe0f, 0x200d)}]`, "gu"), "");
  const r = spawnSync(py, [script, "--request-file", "-", "--timeout", String(timeout)], { input, encoding: "utf8", env, timeout: (timeout + 10) * 1000 });
  if (r.status !== 0) throw new Error((r.stderr || String(r.error ?? "Jev falhou")).trim().slice(0, 300));
  return JSON.parse(r.stdout);
}

// Probabilidade de uma resposta noul (formato atual: { noul: 0.67 }); lida com variações do contrato alfa.
export function probNoul(resposta) {
  const v = resposta?.noul ?? resposta?.probability ?? resposta?.score ?? resposta?.value;
  return typeof v === "number" ? v : null;
}
