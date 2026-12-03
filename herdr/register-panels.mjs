#!/usr/bin/env node
// Registra os painéis extras da guilda no layout "traveler" do HERDR:
//   - Grimório (mod skills-menu) e Laboratório (mod lab-menu).
// Para cada um: (1) bloco na pilha do painel lateral (layouts/traveler.json) e (2) botão na barra de abas
// (mods/traveler-tabs/main.js). Idempotente: o que já está registrado não muda. Cria cópias .bak-guilda
// (fora da pasta layouts/, para o HERDR não tratá-las como layout).
//   node register-panels.mjs [<pasta do herdr-app>]
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const home = process.argv[2] ?? join(homedir(), ".config", "herdr-app");
const PANELS = [
  { id: "skills", mod: "skills-menu", label: "Grimório", icon: "mods/traveler-tabs/art/changes.png" },
  { id: "lab", mod: "lab-menu", label: "Laboratório", icon: "mods/traveler-tabs/art/files.png" },
];
const bakDir = join(home, "backups-guilda");
const backup = (file, nome) => { mkdirSync(bakDir, { recursive: true }); copyFileSync(file, join(bakDir, `${nome}.bak-${Date.now()}`)); };

// 1) layout
const layoutFile = join(home, "layouts", "traveler.json");
if (existsSync(layoutFile)) {
  const raw = readFileSync(layoutFile, "utf8");
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const layout = JSON.parse(raw);
  let body = null;
  (function walk(n) {
    if (!n || typeof n !== "object") return;
    if (n.id === "panel-body" && Array.isArray(n.children)) body = n;
    for (const v of Object.values(n)) if (v && typeof v === "object") walk(v);
  })(layout);
  if (!body) console.log("layout traveler: pilha 'panel-body' não encontrada; nada feito.");
  else {
    const novos = PANELS.filter((p) => !body.children.some((c) => c.id === p.id));
    if (!novos.length) console.log("layout traveler: painéis já registrados.");
    else {
      backup(layoutFile, "traveler.json");
      for (const p of novos) body.children.push({ id: p.id, type: "block", content: { mod: p.mod } });
      writeFileSync(layoutFile, JSON.stringify(layout, null, 2).replace(/\n/g, eol) + eol);
      console.log(`layout traveler: acrescentado(s) ${novos.map((p) => p.id).join(", ")}.`);
    }
  }
} else console.log("layout traveler não encontrado; pulei o layout.");

// 2) botões na barra de abas
const tabsFile = join(home, "mods", "traveler-tabs", "main.js");
if (existsSync(tabsFile)) {
  let t = readFileSync(tabsFile, "utf8");
  const original = t;
  let anterior = /\.child\(panelButton\("guild",[^\n]*\)\)(\r?\n)/;
  for (const p of PANELS) {
    // lista de painéis habilitados
    const linha = t.match(/const enabled = .*;/);
    if (linha && !linha[0].includes(`"${p.id}"`)) t = t.replace(linha[0], linha[0].replace(/\];$/, `, "${p.id}"];`));
    // botão
    if (!t.includes(`panelButton("${p.id}"`)) {
      if (!anterior.test(t)) { console.log(`traveler-tabs: âncora não encontrada para ${p.id}; botão não registrado.`); break; }
      t = t.replace(anterior, (m, nl) => `${m.replace(/\r?\n$/, "")}${nl}      .child(panelButton("${p.id}", "${p.label}", "${p.icon}"))${nl}`);
    }
    anterior = new RegExp(`\\.child\\(panelButton\\("${p.id}",[^\\n]*\\)\\)(\\r?\\n)`);
  }
  if (t !== original) { backup(tabsFile, "traveler-tabs-main.js"); writeFileSync(tabsFile, t); console.log("traveler-tabs: botões acrescentados."); }
  else console.log("traveler-tabs: botões já registrados.");
} else console.log("traveler-tabs não encontrado; pulei os botões.");
