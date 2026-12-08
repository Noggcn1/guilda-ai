// Laboratório do Alquimista: onde nascem skills e plugins. Explica o que cada um é e para que serve,
// guarda o rascunho (laboratorio/rascunhos/) e abre uma IA que conduz o ritual: perguntas, melhorias
// e, só com a sua aprovação, a geração dos arquivos. As regras do ritual estão em laboratorio/roteiro-ritual.md.

import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { salao } from "./salao.js";
import { appHome, exec, run, theme, checking, notify } from "herdr";

const FONT = "Cascadia Mono"; // legível; a VGA pixelada cansava a leitura
const HOME = appHome();
const LAB = `${HOME}/mods/lab-menu/lab.mjs`;
const BG = "mods/lab-menu/bg.svg";
const GUILDA = "__GUILDA_DIR__"; // sede da guilda (a IA abre aqui)

const TIPOS = {
  skill: {
    icon: "📜", label: "Skill", color: "#f2c14e",
    what: "Uma pasta que ensina a IA a fazer bem uma coisa específica.",
    has: "SKILL.md (nome, quando usar e instruções) e, se precisar, references/, scripts/ e assets/.",
    use: "Padronizar um jeito de trabalhar, dar à IA um conhecimento que ela não tem e rodar processos repetíveis.",
    when: "Quando é UMA capacidade. Comece sempre por aqui.",
    out: "skills/<nome>/",
  },
  plugin: {
    icon: "🧩", label: "Plugin", color: "#c58bff",
    what: "Um pacote que reúne várias peças para instalar de uma vez.",
    has: "Skills, comandos, agentes, hooks (ações automáticas) e conexões MCP, descritos num plugin.json.",
    use: "Juntar várias peças num tema só, automatizar eventos, conectar serviços e distribuir com versão.",
    when: "Quando precisa de mais de uma peça, de hooks/conexões ou de distribuição.",
    out: "plugins/<nome>/",
  },
};

export default class Laboratorio extends View {
  init(_props, cx) {
    this.data = null;
    this.error = null;
    this.tipo = "skill";
    this.helpOpen = true;
    this.resuming = null; // arquivo do rascunho com o menu "retomar com" aberto
    if (checking()) return;
    this.refresh(cx);
    cx.timer.every(15000, (cx) => this.refresh(cx));
  }

  refresh(cx) {
    cx.spawn(async (cx) => {
      try { this.data = await this.lab_(["list"]); this.error = null; }
      catch (e) { this.error = `Não consegui ler o laboratório: ${e.message ?? e}`; }
      cx.notify();
    });
  }

  async lab_(args) {
    const r = await exec("node", [LAB, ...args], { timeout: 20000 });
    const out = JSON.parse(r.stdout || "{}");
    if (!out.ok) throw new Error(out.error || "falhou");
    return out;
  }

  openPath(path) {
    if (!path) return;
    // O HERDR não informa o sistema como o Node (process.platform): reconhece o Windows pelo caminho (C:... ou \servidor...).
    const win = /^[A-Za-z]:[\\/]|^\\\\/.test(String(path));
    exec(win ? "explorer" : "xdg-open", [path]).catch(() => {});
  }

  prompt(d, resume) {
    const t = TIPOS[d.tipo];
    const novo = !resume && /^(nova-skill|novo-plugin)(-d+)?$/.test(d.nome);
    const inicio = novo
      ? `Vamos começar o ritual para criar ${d.tipo === "plugin" ? "um plugin" : "uma skill"}. Antes de tudo, pergunte o nome e o que deve fazer (uma pergunta por vez) e grave no rascunho: troque o "nome:" do cabeçalho e preencha "Ideia".`
      : `${resume ? "Vamos retomar" : "Vamos começar"} o ritual para criar ${d.tipo === "plugin" ? "um plugin" : "uma skill"} chamado "${d.nome}".`;
    return `Você é o Alquimista da guilda. ${inicio} Tudo que a guilda cria vale para qualquer IA (Claude, Codex ou outra): escreva de forma universal, sem recursos de uma IA só. Leia o AGENTS.md, laboratorio/roteiro-ritual.md, laboratorio/guia-${d.tipo}.md e o rascunho laboratorio/rascunhos/${d.file}. Siga o roteiro: uma pergunta por vez, proponha melhorias a cada versão e, em toda versão (e ao retomar), faça a revisão de brechas e melhorias do roteiro antes de seguir. Só gere os arquivos finais quando eu aprovar.${d.tipo === "skill" ? " Se a skill skill-creator (da Anthropic) estiver instalada, use-a para estruturar o SKILL.md, testar com casos reais e afinar a descrição; o roteiro da guilda continua valendo." : ""} O resultado vai em ${novo ? t.out : t.out.replace("<nome>", d.nome)}.`;
  }

  open(d, agent, resume) {
    run("tab.new", { folder: GUILDA, argv: [agent, this.prompt(d, resume)], name: `Lab: ${d.nome}`.slice(0, 24) });
  }

  // A IA pergunta nome e objetivo no próprio ritual: aqui só escolhe o tipo e quem conduz.
  begin(agent, cx) {
    cx.spawn(async (cx) => {
      try {
        const r = await this.lab_(["add", "", this.tipo, "ambas", ""]);
        this.open({ file: r.file, nome: r.nome, tipo: this.tipo }, agent, false);
        await this.refresh(cx);
      } catch (e) { notify({ title: "Não consegui criar o rascunho", body: String(e.message ?? e), level: "error" }); }
      cx.notify();
    });
  }

  btn(id, text, on, color, onClick) {
    const t = theme();
    return div().id(id).flex_none().px(10).h(30).flex().items_center().rounded(4).border(1).text_size(14)
      .border_color(on ? color : t.border).text_color(on ? "#10101a" : t.foreground).bg(on ? color : `${t.background}99`)
      .cursor_pointer().hover((s) => s.border_color(color))
      .on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); }).child(text);
  }

  group(label, kids, t) {
    return v_flex().gap(3)
      .child(div().text_size(12).text_color(t.dim).child(label.toUpperCase()))
      .child(h_flex().gap(6).items_center().flex_wrap().children(kids));
  }

  helpCard(t) {
    const k = TIPOS[this.tipo];
    const line = (title, text) => v_flex().gap(1)
      .child(div().text_size(12).text_color(k.color).child(title))
      .child(div().text_size(13).text_color(t.foreground).child(text));
    return v_flex().id("lab-help").flex_none().px(10).py(8).gap(6).rounded(4).border(1).border_color(`${k.color}88`).bg(`${t.background}cc`)
      .child(h_flex().gap(8).items_center().cursor_pointer()
        .on_click((_e, cx) => { this.helpOpen = !this.helpOpen; cx.notify(); })
        .child(div().flex_1().text_size(15).text_color(k.color).child(`${k.icon} O que é ${this.tipo === "skill" ? "uma skill" : "um plugin"}?`))
        .child(div().text_size(13).text_color(t.dim).child(this.helpOpen ? "▾" : "▸")))
      .when(this.helpOpen, (el) => el
        .child(line("O QUE É", k.what))
        .child(line("O QUE CONTÉM", k.has))
        .child(line("PARA QUE SERVE", k.use))
        .child(line("QUANDO USAR", k.when))
        .child(line("ONDE FICA O RESULTADO", `${k.out} (na base privada da guilda)`))
        .child(h_flex().gap(6).items_center().flex_wrap()
          .child(this.btn("lab-guide", "📖 Guia completo", false, k.color, () => this.openPath(this.data?.guias?.[`guia-${this.tipo}`] ?? ""))
          )
          .child(this.btn("lab-roteiro", "🧭 Roteiro do ritual", false, k.color, () => this.openPath(this.data?.guias?.["roteiro-ritual"] ?? "")))));
  }

  draftRow(d, t) {
    const k = TIPOS[d.tipo];
    const done = d.status === "gerada";
    const badge = (text, color, filled) => div().flex_none().px(6).py(1).rounded(3).border(1).border_color(color).text_size(12)
      .text_color(filled ? "#10101a" : color).bg(filled ? color : "#00000000").child(text);
    const rows = [v_flex().id(`dr-${d.file}`).flex_none().mx(10).mb(5).px(10).py(6).gap(4).rounded(4).border(1).border_color(`${k.color}88`).bg(`${t.background}cc`)
      .child(div().text_size(16).text_color(k.color).child(d.nome))
      .child(h_flex().gap(6).items_center().flex_wrap()
        .child(badge(`${k.icon} ${k.label}`, k.color, true))
        .child(badge(done ? "✨ gerada" : "🧪 em ritual", done ? "#4fd18b" : "#ffb347", false)))
      .child(h_flex().gap(6).items_center().flex_wrap()
        .child(this.btn(`rs-${d.file}`, done ? "↺ Refinar com IA" : "↺ Retomar com IA", false, k.color, (cx) => { this.resuming = this.resuming === d.file ? null : d.file; cx.notify(); }))
        .child(this.btn(`ro-${d.file}`, "📄 Rascunho", false, t.accent, () => this.openPath(d.path)))
        .when(Boolean(d.saida), (el) => el.child(this.btn(`rr-${d.file}`, "📂 Resultado", false, "#4fd18b", () => this.openPath(d.saida)))))];
    if (this.resuming === d.file) {
      rows.push(h_flex().flex_none().px(20).pb(6).gap(6).items_center().flex_wrap()
        .child(div().text_size(14).text_color(t.dim).child("Com qual IA?"))
        .child(this.btn(`rc-${d.file}`, "Claude", false, "#f2c14e", (cx) => { this.resuming = null; this.open(d, "claude", true); cx.notify(); }))
        .child(this.btn(`rx-${d.file}`, "Codex", false, "#c58bff", (cx) => { this.resuming = null; this.open(d, "codex", true); cx.notify(); })));
    }
    return rows;
  }

  render(cx) {
    const t = theme();
    const list = this.data?.rascunhos ?? [];
    const form = v_flex().flex_none().px(10).py(6).gap(8)
      .child(this.group("O que vamos criar?", Object.entries(TIPOS).map(([id, k]) =>
        this.btn(`tp-${id}`, `${k.icon} ${k.label}`, this.tipo === id, k.color, (cx) => { this.tipo = id; cx.notify(); })), t))
      .child(this.helpCard(t))
      .child(div().text_size(12).text_color(t.dim).child("A IA pergunta o nome e o que deve fazer, e revisa brechas e melhorias a cada versão."))
      .child(this.group("Iniciar o ritual com", [
        this.btn("go-claude", "⚗ Claude", true, "#f2c14e", (cx) => this.begin("claude", cx)),
        this.btn("go-codex", "⚗ Codex", true, "#c58bff", (cx) => this.begin("codex", cx))], t));
    const body = this.error ? [div().px(12).py(6).text_size(14).text_color(t.ansi1).child(this.error)]
      : [form,
         div().flex_none().px(10).pt(10).pb(4).text_size(13).text_color(t.dim).child(`RASCUNHOS (${list.length})`),
         ...(list.length ? list.flatMap((d) => this.draftRow(d, t)) : [div().px(14).py(4).text_size(14).text_color(t.dim).child("Nenhuma criação ainda.")])];
    return v_flex().size_full().min_h(0).relative().font_family(FONT).text_size(13).text_color(t.foreground).bg(t.chrome)
      .child(salao())
      .child(h_flex().h(42).flex_none().px(12).gap(8).items_center().border_b(1).border_color(t.border)
        .child(div().flex_1().text_size(18).text_color(t.accent).child(h_flex().gap(6).items_center().child(image("mods/traveler-tabs/art/files.png").size(24).flex_none()).child("Laboratório do Alquimista")))
        .child(div().id("lab-folder").flex_none().px(5).rounded(3).text_size(16).text_color(t.dim).tooltip("Abrir a pasta do laboratório")
          .hover((el) => el.bg(t.hover).text_color(t.foreground)).on_click(() => this.openPath(this.data?.lab ?? GUILDA)).child("📂")))
      .child(v_flex().flex_1().min_h(0).py(4).gap(1).overflow_y_scrollbar().mode("always").children(body));
  }
}
