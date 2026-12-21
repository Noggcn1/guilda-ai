// Forja do Ferreiro: catálogo dos manuais de instalação e conexão (MCP, ferramentas, aparência).
// Cada item abre o manual ou uma aba do Claude/Codex que guia a instalação passo a passo, pedindo o seu ok.

import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { salao } from "./salao.js";
import { exec, run, theme } from "herdr";

const FONT = "Cascadia Mono";
const GUILDA = "__GUILDA_DIR__";
const DOCS = "__SKILL_DIR__/docs";

const GRUPOS = [
  { nome: "Conexões (MCP)", cor: "#7cc7ff", itens: [
    { id: "clickup", file: "manual-clickup-mcp.md", icon: "✅", titulo: "ClickUp", desc: "Ler e (com confirmação) criar tarefas do ClickUp." },
    { id: "m365", file: "manual-microsoft-365.md", icon: "📧", titulo: "Microsoft 365", desc: "Outlook, Teams e SharePoint pelo conector." },
    { id: "notion", file: "manual-notion-mcp.md", icon: "📝", titulo: "Notion", desc: "Buscar e editar páginas do Notion." },
    { id: "discord", file: "manual-mcp-discord.md", icon: "💬", titulo: "Discord", desc: "Ler e enviar mensagens em um servidor." },
    { id: "github", file: "manual-github-mcp.md", icon: "🐙", titulo: "GitHub (MCP)", desc: "Ler repositórios e PRs com permissões mínimas." },
  ] },
  { nome: "Ferramentas", cor: "#f2c14e", itens: [
    { id: "ias", file: "manual-instalar-claude-codex.md", icon: "🤖", titulo: "Claude Code e Codex", desc: "Instalar as duas IAs e ligar à guilda." },
    { id: "git", file: "manual-git-github.md", icon: "🌿", titulo: "Git e GitHub CLI", desc: "Instalar git e gh, identificar-se e ativar a trava de segredos." },
    { id: "chrome", file: "manual-claude-chrome.md", icon: "🌐", titulo: "Claude in Chrome", desc: "Testar telas no navegador, com confirmação." },
    { id: "meetily", file: "manual-meetily.md", icon: "🎙", titulo: "Meetily (reuniões)", desc: "Gravar e transcrever reuniões na própria máquina." },
    { id: "jev", file: "manual-jev-openrouter.md", icon: "🧭", titulo: "Jev (OpenRouter)", desc: "Estrelas da missão e triagem de risco." },
  ] },
  { nome: "Aparência e uso", cor: "#c58bff", itens: [
    { id: "icone", file: "manual-icone-herdr.md", icon: "🛡", titulo: "Ícone do HERDR", desc: "Trocar o ícone do executável pelo Solarius." },
    { id: "skills", file: "manual-skills-uso.md", icon: "📖", titulo: "Uso das skills", desc: "Folhas do Grimório e escolha pelo Jev." },
  ] },
];

export default class Forja extends View {
  init(_props, _cx) {
    this.escolhendo = null; // id do item com "Com qual IA?" aberto
  }

  openPath(path) {
    const win = /^[A-Za-z]:[\\/]|^\\\\/.test(String(path));
    exec(win ? "explorer" : "xdg-open", [path]).catch(() => {});
  }

  prompt(it) {
    return `Você é o ferreiro da guilda. Vou instalar ou conectar: "${it.titulo}". Leia o AGENTS.md e o manual ${DOCS}/${it.file}. Guie-me passo a passo, uma etapa por vez: explique o que cada comando faz e as permissões envolvidas, peça o meu ok antes de instalar ou alterar qualquer coisa, respeite se eu recusar, e faça cópia antes de editar arquivos de configuração. Login, senha, código e token são sempre meus: nunca peça para colar nem grave segredos em arquivo. No fim, confira que funcionou e resuma o que mudou.`;
  }

  abrir(it, agent) {
    run("tab.new", { folder: GUILDA, argv: [agent, this.prompt(it)], name: `Forja: ${it.titulo}`.slice(0, 24) });
  }

  btn(id, text, color, onClick) {
    const t = theme();
    return div().id(id).flex_none().px(10).h(30).flex().items_center().rounded(4).border(1).text_size(14)
      .border_color(t.border).text_color(t.foreground).bg(`${t.background}99`)
      .cursor_pointer().hover((s) => s.border_color(color))
      .on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); }).child(text);
  }

  card(it, cor, t) {
    const rows = [v_flex().id(`fj-${it.id}`).flex_none().mx(10).mb(5).px(10).py(6).gap(4).rounded(4).border(1).border_color(`${cor}88`).bg(`${t.background}cc`)
      .child(div().text_size(16).text_color(cor).child(`${it.icon} ${it.titulo}`))
      .child(div().text_size(13).text_color(t.foreground).child(it.desc))
      .child(h_flex().gap(6).items_center().flex_wrap()
        .child(this.btn(`fm-${it.id}`, "📄 Manual", cor, () => this.openPath(`${DOCS}/${it.file}`)))
        .child(this.btn(`fi-${it.id}`, "⚒ Instalar com IA", cor, (cx) => { this.escolhendo = this.escolhendo === it.id ? null : it.id; cx.notify(); })))];
    if (this.escolhendo === it.id) {
      rows.push(h_flex().flex_none().px(20).pb(6).gap(6).items_center().flex_wrap()
        .child(div().text_size(14).text_color(t.dim).child("Com qual IA?"))
        .child(this.btn(`fc-${it.id}`, "Claude", "#f2c14e", (cx) => { this.escolhendo = null; this.abrir(it, "claude"); cx.notify(); }))
        .child(this.btn(`fx-${it.id}`, "Codex", "#c58bff", (cx) => { this.escolhendo = null; this.abrir(it, "codex"); cx.notify(); })));
    }
    return rows;
  }

  render(_cx) {
    const t = theme();
    const body = [div().flex_none().px(12).py(6).text_size(13).text_color(t.dim).child("Escolha o manual e a IA que conduz a instalação. Ela explica cada passo e pede o seu ok antes de mudar algo."),
      ...GRUPOS.flatMap((g) => [
        div().flex_none().px(10).pt(10).pb(4).text_size(13).text_color(g.cor).child(g.nome.toUpperCase()),
        ...g.itens.flatMap((it) => this.card(it, g.cor, t)),
      ])];
    return v_flex().size_full().min_h(0).relative().font_family(FONT).text_size(13).text_color(t.foreground).bg(t.chrome)
      .child(salao())
      .child(h_flex().h(42).flex_none().px(12).gap(8).items_center().border_b(1).border_color(t.border)
        .child(div().flex_1().text_size(18).text_color(t.accent).child("⚒ Forja do Ferreiro"))
        .child(div().id("fj-folder").flex_none().px(5).rounded(3).text_size(16).text_color(t.dim).tooltip("Abrir a pasta dos manuais")
          .hover((el) => el.bg(t.hover).text_color(t.foreground)).on_click(() => this.openPath(DOCS)).child("📂")))
      .child(v_flex().flex_1().min_h(0).py(4).gap(1).overflow_y_scrollbar().mode("always").children(body));
  }
}
