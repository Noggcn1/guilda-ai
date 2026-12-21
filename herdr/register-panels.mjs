#!/usr/bin/env node
// Registra os painéis extras da guilda no layout "traveler" do HERDR:
//   - Documentos e Reuniões (mod guild-menu com props.view), Grimório (mod skills-menu) e Laboratório (mod lab-menu) e Forja do Ferreiro (mod forja-menu).
// Para cada um: (1) bloco na pilha do painel lateral (layouts/traveler.json) e (2) botão na barra de abas
// (mods/traveler-tabs/main.js). Idempotente: o que já está registrado não muda. Cria cópias .bak-guilda
// (fora da pasta layouts/, para o HERDR não tratá-las como layout).
//   node register-panels.mjs [<pasta do herdr-app>]
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const home = process.argv[2] ?? join(homedir(), ".config", "herdr-app");
const PANELS = [
  { id: "guild", mod: "guild-menu", label: "Salão da Guilda", icon: "⚔" },
  { id: "docs", mod: "guild-menu", props: { view: "docs" }, label: "Documentos", icon: "📜" },
  { id: "meet", mod: "guild-menu", props: { view: "reunioes" }, label: "Reuniões", icon: "🎙" },
  { id: "skills", mod: "skills-menu", label: "Grimório", icon: "📖" },
  { id: "lab", mod: "lab-menu", label: "Laboratório", icon: "⚗" },
  { id: "forja", mod: "forja-menu", label: "Forja do Ferreiro", icon: "mods/forja-menu/art/bigorna.svg" },
];
const bakDir = join(home, "backups-guilda");
const backup = (file, nome) => { mkdirSync(bakDir, { recursive: true }); copyFileSync(file, join(bakDir, `${nome}.bak-${Date.now()}`)); };

const ehInbox = (c) => /inbox/i.test(String(c?.id ?? "")) || /inbox/i.test(String(c?.content?.mod ?? ""));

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
    // A guilda não usa o Inbox do HERDR (ele falha ao criar a pasta no Windows): tira da pilha.
    const temInbox = body.children.some(ehInbox);
    const ativoInbox = typeof body.active === "string" && body.active.toLowerCase().includes("inbox");
    if (!novos.length && !temInbox && !ativoInbox) console.log("layout traveler: painéis já registrados.");
    else {
      backup(layoutFile, "traveler.json");
      body.children = body.children.filter((c) => !ehInbox(c));
      for (const p of novos) body.children.push({ id: p.id, type: "block", content: p.props ? { mod: p.mod, props: p.props } : { mod: p.mod } });
      if (ativoInbox || !body.children.some((c) => c.id === body.active)) body.active = body.children.find((c) => c.id === "guild")?.id ?? body.children[0]?.id;
      writeFileSync(layoutFile, JSON.stringify(layout, null, 2).replace(/\n/g, eol) + eol);
      console.log(`layout traveler: ${novos.length ? `acrescentado(s) ${novos.map((p) => p.id).join(", ")}; ` : ""}${temInbox ? "Inbox removido." : "ok."}`);
    }
  }
} else console.log("layout traveler não encontrado; pulei o layout.");

// 2) botões na barra de abas
const tabsFile = join(home, "mods", "traveler-tabs", "main.js");
if (existsSync(tabsFile)) {
  let t = readFileSync(tabsFile, "utf8");
  const original = t;
  // Âncora do primeiro botão da guilda: o do Inbox original (que a guilda substitui) ou, sem ele, o de Changes.
  let anterior = /\.child\(panelButton\("inbox",[^\n]*\)\)(\r?\n)/.test(t)
    ? /\.child\(panelButton\("inbox",[^\n]*\)\)(\r?\n)/
    : /\.when\(enabled\.includes\("changes"\), el => el\.child\(panelButton\("changes",[^\n]*\)\)\)(\r?\n)/;
  for (const p of PANELS) {
    // lista de painéis habilitados
    const linha = t.match(/const enabled = .*;/);
    if (linha && !linha[0].includes(`"${p.id}"`)) t = t.replace(linha[0], linha[0].replace(/\];$/, `, "${p.id}"];`));
    // botão
    // Botão já registrado com outro ícone ou nome: atualiza a linha.
    t = t.replace(new RegExp(`\\.child\\(panelButton\\("${p.id}",[^\\n]*\\)\\)`),`.child(panelButton("${p.id}", "${p.label}", "${p.icon}"))`);
    if (!t.includes(`panelButton("${p.id}"`)) {
      if (!anterior.test(t)) { console.log(`traveler-tabs: âncora não encontrada para ${p.id}; botão não registrado.`); break; }
      t = t.replace(anterior, (m, nl) => `${m.replace(/\r?\n$/, "")}${nl}      .child(panelButton("${p.id}", "${p.label}", "${p.icon}"))${nl}`);
    }
    anterior = new RegExp(`\\.child\\(panelButton\\("${p.id}",[^\\n]*\\)\\)(\\r?\\n)`);
  }
  // Ícone que não é arquivo (emoji): o botão mostra só o ícone e o nome vira dica.
  t = t.replace(".child(image(icon).size(20).flex_none()).child(label);", '.when(!icon.includes("/"), el => el.tooltip(label).child(div().text_size(16).child(icon))).when(icon.includes("/"), el => el.child(image(icon).size(20).flex_none()).child(label));');
  // Ícone .svg próprio da guilda: o botão mostra só o desenho (nome na dica), sem texto ao lado.
  t = t.replace('.when(icon.includes("/"), el => el.child(image(icon).size(20).flex_none()).child(label));', '.when(icon.includes("/") && icon.endsWith(".svg"), el => el.tooltip(label).child(image(icon).w(28).h(22).flex_none())).when(icon.includes("/") && !icon.endsWith(".svg"), el => el.child(image(icon).size(20).flex_none()).child(label));');
  // Tira o botão e o item "inbox" da lista de painéis habilitados.
  t = t.replace(/^[^\n]*panelButton\("inbox"[^\n]*\r?\n/gm, "");
  t = t.replace(/const enabled = [^\n]*/, (l) => l.replace(/"inbox",\s*/g, "").replace(/,\s*"inbox"/g, ""));
  if (t !== original) { backup(tabsFile, "traveler-tabs-main.js"); writeFileSync(tabsFile, t); console.log("traveler-tabs: botões acrescentados."); }
  else console.log("traveler-tabs: botões já registrados.");
} else console.log("traveler-tabs não encontrado; pulei os botões.");
