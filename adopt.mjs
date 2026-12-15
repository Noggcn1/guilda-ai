#!/usr/bin/env node
// Adota um projeto na guilda.
//   node adopt.mjs --base <pasta da guilda> --nome <projeto> --pasta <pasta do projeto>
// Sem argumentos, pergunta. Cria base/projetos/<nome>/ (ficha e contexto) e, na pasta do
// projeto, README.md e AGENTS.md SOMENTE se não existirem. Não mexe no .gitignore nem em
// mais nada do projeto; missões e sessões ficam na guilda, nunca no repositório do projeto.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";

const AQUI = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = async (q, def = "") => ((await rl.question(`${q}${def ? ` [${def}]` : ""}: `)).trim() || def);

const base = resolve(flag("--base") ?? await ask("Pasta da base da guilda"));
const pasta = resolve(flag("--pasta") ?? await ask("Pasta do projeto (o repositório dele)"));
const nome = (flag("--nome") ?? await ask("Nome do projeto", basename(pasta))).replace(/[^\w.-]+/g, "-");
rl.close();
if (!existsSync(join(base, "AGENTS.md"))) throw new Error(`${base} não parece uma base da guilda (sem AGENTS.md)`);
if (!existsSync(pasta)) throw new Error(`Pasta do projeto não existe: ${pasta}`);

let remoto = "(sem remoto)";
try { remoto = execFileSync("git", ["-C", pasta, "remote", "get-url", "origin"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || remoto; } catch {}

const dest = join(base, "projetos", nome);
const registro = join(dest, "documentacao.txt");
const perfil = flag("--docs") || (existsSync(registro) ? readFileSync(registro, "utf8").trim() : "guia");
const modelos = {
  guia: { guia: "Finalidade|Tecnologias|Dependências|Integrações|Pontos de entrada|Como rodar|Testes|Ambientes|Hospedagem|Implantação|Agendamento" },
  completo: {
    mvp: "Problema|Público|Escopo|Critérios de sucesso",
    "visao-viabilidade": "Visão|Custos|Riscos|Viabilidade",
    processo: "Atores|Entradas|Fluxo de negócio|Exceções",
    requisitos: "Regras de negócio|Requisitos|Critérios de aceite",
    especificacao: "Arquitetura|Dados|Interfaces|Testes",
    entrega: "Implantação|Reversão|Transição|Responsáveis",
    decisoes: "Data e motivo|Alternativas|Pendências",
    cards: "Histórias do MVP|Prioridades|Aceite",
    "mapa-mental": "Tema central|Ramos|Relações"
  }
};
if (!Object.hasOwn(modelos, perfil)) throw Error("Use --docs guia ou completo");
const verificar = args.includes("--verificar");
if (verificar || flag("--docs")) {
  const docs = join(pasta, "docs");
  if (!verificar) mkdirSync(docs, { recursive: true });
  for (const [id, secoes] of Object.entries(modelos[perfil])) {
    const arquivo = join(docs, id + ".md");
    const modelo = "# " + nome + " — " + id.replaceAll("-", " ") + "\n\n" +
      secoes.split("|").map(t => "## " + t + "\n\nA confirmar.\n").join("\n");
    if (!verificar) {
      if (!existsSync(arquivo)) writeFileSync(arquivo, modelo, { flag: "wx" });
    } else {
      const texto = existsSync(arquivo) ? readFileSync(arquivo, "utf8").replaceAll("\r\n", "\n").trim() : "";
      if (!texto || texto === modelo.trim()) {
        console.log(texto ? "Modelo intacto" : "Ausente ou vazio", arquivo);
        process.exitCode = 1;
      }
    }
  }
  if (verificar) process.exit(process.exitCode || 0);
}
mkdirSync(dest, { recursive: true });
if (flag("--docs")) writeFileSync(registro, perfil);
console.log("Se Graphify estiver disponível, ofereça o mapa. Registre na ficha a data e o commit ou a recusa.");
const grava = (f, t) => { if (existsSync(f)) { console.log(`já existe, mantido: ${f}`); return; } writeFileSync(f, t); console.log(`criado: ${f}`); };
grava(join(dest, "projeto.md"), `---\nnome: ${nome}\npasta: ${pasta}\nremoto: ${remoto}\n---\n\n# ${nome}\n\n- **Pasta local:** ${pasta}\n- **Repositório:** ${remoto}\n- **Como rodar/testar:** (preencher; o detalhe fica no README.md do projeto)\n\nMissões deste projeto: campo \`projeto: ${nome}\` na tarefa. Sessões: \`sessoes/<agente>/AAAA-MM-DD-${nome}-assunto.md\`.\n`);
grava(join(dest, "contexto.md"), `# Contexto — ${nome}\n\nDecisões, glossário e pontos de atenção deste projeto (só da guilda; não sobem no repositório dele).\n`);
for (const f of ["README.md", "AGENTS.md"]) {
  const t = readFileSync(join(AQUI, "modelos", "projeto", f), "utf8").replaceAll("NOME DO PROJETO", nome);
  grava(join(pasta, f), t);
}
console.log(`Projeto "${nome}" adotado. Revise e complete README.md/AGENTS.md antes de commitar no repositório do projeto.`);
