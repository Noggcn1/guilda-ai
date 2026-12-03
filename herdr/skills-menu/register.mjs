#!/usr/bin/env node
// Registra o painel "Grimório" (mod skills-menu) no layout "traveler" do HERDR:
//   1) acrescenta o bloco "skills" na pilha do painel lateral (layouts/traveler.json);
//   2) acrescenta o botão na barra de abas (mods/traveler-tabs/main.js).
// Idempotente: se já estiver registrado, não muda nada. Faz uma cópia .bak-grimorio antes de alterar.
//   node register.mjs [<pasta do herdr-app>]
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const home = process.argv[2] ?? join(homedir(), ".config", "herdr-app");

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
  else if (body.children.some((c) => c.id === "skills")) console.log("layout traveler: Grimório já registrado.");
  else {
    copyFileSync(layoutFile, `${layoutFile}.bak-grimorio`);
    body.children.push({ id: "skills", type: "block", content: { mod: "skills-menu" } });
    writeFileSync(layoutFile, JSON.stringify(layout, null, 2).replace(/\n/g, eol) + eol);
    console.log("layout traveler: bloco 'skills' acrescentado.");
  }
} else console.log("layout traveler não encontrado; pulei o layout.");

// 2) botão na barra de abas
const tabsFile = join(home, "mods", "traveler-tabs", "main.js");
if (existsSync(tabsFile)) {
  let t = readFileSync(tabsFile, "utf8");
  if (t.includes('panelButton("skills"')) console.log("traveler-tabs: botão já registrado.");
  else {
    const ancora = /(\.child\(panelButton\("guild",[^\n]*\)\))(\r?\n)/;
    if (!ancora.test(t) || !t.includes('"guild"]')) console.log("traveler-tabs: âncora não encontrada; botão não registrado.");
    else {
      copyFileSync(tabsFile, `${tabsFile}.bak-grimorio`);
      t = t.replace('"guild"]', '"guild", "skills"]')
        .replace(ancora, (_m, linha, nl) => `${linha}${nl}      .child(panelButton("skills", "Grimório", "mods/traveler-tabs/art/changes.png"))${nl}`);
      writeFileSync(tabsFile, t);
      console.log("traveler-tabs: botão 'Grimório' acrescentado.");
    }
  }
} else console.log("traveler-tabs não encontrado; pulei o botão.");
