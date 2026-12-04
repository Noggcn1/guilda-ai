// Grimório: as skills instaladas nesta máquina, de todas as IAs (Claude, Codex, pasta comum) e
// dos plugins. Mostra de onde vem cada uma e quais já existem em mais de uma IA (compartilhadas).
// Sincroniza a central e gerencia os links pessoais por IA.

import { View, div, image } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { salao } from "./salao.js";
import { appHome, exec, theme, checking, notify } from "herdr";

const FONT = "Cascadia Mono"; // legível; a VGA pixelada cansava a leitura
const HOME = appHome();
const SYNC = `${HOME}/mods/skills-menu/sync.mjs`;
const SHARE = `${HOME}/mods/skills-menu/share.mjs`;
const BG = "mods/skills-menu/bg.svg";
const PAGE = 30;
const SHORT = 110;

// Cor de cada IA (bright, para o fundo escuro).
const AIS = {
  claude: { label: "Claude", color: "#f2c14e" },
  codex: { label: "Codex", color: "#c58bff" },
  agents: { label: "Comum", color: "#4fd18b" },
};
const SHARED = "#5ad1d1";
// Serve para as duas IAs? (heurística pelos sinais no SKILL.md; ver scan.mjs)
const COMPAT = {
  universal: { text: "✓ serve para as duas IAs", color: "#4fd18b", tipBase: "Sem sinais de ferramentas de uma IA só (estimativa pelo texto da skill)" },
  claude: { text: "⚠ feita para o Claude", color: "#ffb347", tipBase: "Usa recursos do Claude; no Codex pode precisar de ajuste" },
  codex: { text: "⚠ feita para o Codex", color: "#ffb347", tipBase: "Usa recursos do Codex; no Claude pode precisar de ajuste" },
  mista: { text: "⚠ mista", color: "#ffb347", tipBase: "Cita recursos das duas IAs" },
};
const FILTERS = [
  { id: "all", label: "Todas" },
  { id: "claude", label: "Claude" },
  { id: "codex", label: "Codex" },
  { id: "plugin", label: "Plugins" },
  { id: "shared", label: "Compartilhadas" },
  { id: "central", label: "Central" },
  { id: "pending", label: "Pendentes" },
  { id: "disabled", label: "Desativadas" },
];

export default class Grimorio extends View {
  init(_props, cx) {
    this.skills = [];
    this.loading = true;
    this.error = null;
    this.filter = "all";
    this.shown = PAGE;
    this.open = new Set();
    this.search = InputState.new({ placeholder: "Buscar skill… (nome ou descrição)" });
    this.search.on("change", (_e, cx) => { this.shown = PAGE; cx.notify(); });
    if (checking()) { this.loading = false; return; }
    this.scan(cx);
    // Relê a cada minuto. Só com a central automática ligada (opcional, por máquina) as skills novas
    // vão para a central; desligada, o Grimório apenas lista o que a pessoa já tem.
    cx.timer.every(60000, (cx) => this.scan(cx, true));
  }

  // Roda o sync.mjs (move/compartilha o que for automático) e lê o resultado já classificado.
  scan(cx, silent = false, args = []) {
    if (this.busy) return;
    this.busy = true;
    if (!silent) { this.loading = true; cx.notify(); }
    cx.spawn(async (cx) => {
      try {
        const r = await exec("node", [SYNC, ...args], { timeout: 60000 });
        const out = JSON.parse(r.stdout || "{}");
        if (r.code === 0) {
          this.skills = out.skills ?? [];
          this.auto = out.automatico === true;
          this.error = null;
          for (const a of out.acoes ?? []) notify({ title: "Grimório", body: a, level: /não /.test(a) ? "error" : "success" });
        } else throw new Error(out.error || "Não consegui ler as skills.");
      } catch (e) {
        if (args.length) notify({ title: "Não consegui alterar a skill", body: e.message, level: "error" });
        else if (!silent) this.error = e.message;
      }
      this.busy = false;
      this.loading = false;
      cx.notify();
    });
  }

  folderOf(path) {
    return path.replace(/[\\/]SKILL\.md$/, "");
  }

  openFolder(path) {
    const win = typeof process !== "undefined" ? process.platform === "win32" : true;
    exec(win ? "explorer" : "xdg-open", [this.folderOf(path)]).catch(() => {});
  }

  // A outra IA ainda não tem uma skill com este nome? Então dá para compartilhar com ela.
  shareTarget(s) {
    if (s.estado === "desativada") return null;
    const other = s.ai === "claude" ? "codex" : s.ai === "codex" ? "claude" : null;
    if (!other || this.skills.some((x) => x.ai === other && x.name === s.name)) return null;
    return other;
  }

  // Cria a skill na outra IA (link para skills pessoais, cópia para as de plugin); não sobrescreve.
  share(s, target, cx) {
    if (this.busy) return;
    this.busy = true;
    cx.spawn(async (cx) => {
      try {
        const r = await exec("node", [SHARE, s.path, target], { timeout: 20000 });
        const out = JSON.parse(r.stdout || "{}");
        if (!out.ok) throw new Error(out.error || "falhou");
        notify({ title: `Skill ${s.name} compartilhada`, body: `${AIS[target].label} já pode usar (${out.modo === "link" ? "link para a original" : "cópia"}). Abra uma sessão nova para carregar.`, level: "success" });
      } catch (e) { notify({ title: "Não consegui compartilhar", body: String(e.message ?? e), level: "error" }); }
      this.busy = false;
      this.scan(cx);
    });
  }

  matchesFilter(s, f) {
    if (f === "disabled") return s.estado === "desativada";
    if (s.estado === "desativada") return false;
    if (f === "claude" && s.ai !== "claude") return false;
    if (f === "codex" && s.ai !== "codex") return false;
    if (f === "plugin" && s.origem !== "plugin") return false;
    if (f === "shared" && !s.shared) return false;
    if (f === "central" && !s.central) return false;
    if (f === "pending" && !s.pendente) return false;
    return true;
  }

  matches(s) {
    if (!this.matchesFilter(s, this.filter)) return false;
    const q = this.search.value().trim().toLowerCase();
    return !q || s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q) || s.plugin.toLowerCase().includes(q);
  }

  count(id) {
    return this.skills.filter((s) => this.matchesFilter(s, id)).length;
  }

  // Etiqueta; com { id, tip, onClick } vira botão e/ou ganha dica ao passar o mouse.
  badge(text, color, filled, opt = {}) {
    let b = div().flex_none().px(6).py(1).rounded(3).border(1).border_color(color).text_size(12)
      .text_color(filled ? "#10101a" : color).bg(filled ? color : "#00000000").child(text);
    if (opt.id) b = b.id(opt.id);
    if (opt.tip) b = b.tooltip(opt.tip);
    if (opt.onClick) b = b.cursor_pointer().on_click((_e, cx) => { cx.stop_propagation(); opt.onClick(cx); });
    return b;
  }

  chip(f, t) {
    const on = this.filter === f.id;
    return div().id(`f-${f.id}`).flex_none().px(8).h(28).flex().items_center().rounded(4).border(1).text_size(14).cursor_pointer()
      .border_color(on ? t.accent : t.border).text_color(on ? "#10101a" : t.foreground).bg(on ? t.accent : `${t.background}99`)
      .on_click((_e, cx) => { this.filter = f.id; this.shown = PAGE; cx.notify(); })
      .child(`${f.label} ${this.count(f.id)}`);
  }

  row(s, t) {
    const key = `${s.ai}-${s.path}`;
    const opened = this.open.has(key);
    const ai = AIS[s.ai] ?? AIS.agents;
    const origem = s.origem === "plugin" ? `plugin ${s.plugin}` : s.origem;
    const target = this.shareTarget(s);
    const desativada = s.estado === "desativada";
    const comp = COMPAT[s.portabilidade] ?? COMPAT.universal;
    comp.tip = s.portabilidade === "universal" ? comp.tipBase : `${comp.tipBase}: ${s.sinais.join(", ")}`;
    const desc = opened || s.description.length <= SHORT ? s.description : `${s.description.slice(0, SHORT).trimEnd()}…`;
    return v_flex().id(`sk-${key}`).flex_none().mx(10).mb(5).px(10).py(6).gap(4).rounded(4).border(1).border_color(`${ai.color}88`)
      .bg(`${t.background}cc`).cursor_pointer()
      .on_click((_e, cx) => { opened ? this.open.delete(key) : this.open.add(key); cx.notify(); })
      .child(h_flex().gap(8).items_center()
        .child(div().flex_1().min_w(0).truncate().text_size(16).text_color(ai.color).child(s.name))
        .child(div().flex_none().text_size(13).text_color(t.dim).child(opened ? "▾" : "▸")))
      .child(h_flex().gap(6).items_center().flex_wrap()
        .child(this.badge(ai.label, ai.color, true))
        .child(this.badge(origem, t.dim, false, s.central ? { id: `or-${key}`, tip: "Guardada na central da guilda (base privada); as IAs usam links para ela" } : {}))
        .when(s.central, (el) => el.child(this.badge("📚 central", "#d9b36a", false)))
        .when(Boolean(s.estado), (el) => el
          .child(this.badge(desativada ? "Desativada" : "Ativa", t.dim, false))
          .child(this.badge(desativada ? "Reativar" : "Desativar", ai.color, false, {
            id: `toggle-${key}`,
            tip: `${desativada ? "Reativa" : "Desativa"} a skill no ${ai.label}`,
            onClick: (cx) => this.scan(cx, true, [desativada ? "--reativar" : "--desativar", s.nomeCentral, s.ai]),
          })))
        // Ao lado da origem: o botão de compartilhar; depois do clique vira "compartilhada".
        // Skill ⚠ da central fica pendente até você aprovar aqui.
        .when(Boolean(target), (el) => el.child(this.badge(`${s.central && s.portabilidade !== "universal" ? "⏳ aprovar no" : "⇄ usar no"} ${AIS[target]?.label}`, AIS[target]?.color, true, {
          id: `sh-${key}`, tip: s.central ? (s.portabilidade === "universal" ? "Cria o link na outra IA" : "Usa recursos de uma IA só: aprove para criar o link na outra IA") : s.origem === "pessoal" ? "Cria um link: as duas IAs usam a mesma skill" : "Copia a skill para a outra IA",
          onClick: (cx) => this.share(s, target, cx) })))
        .when(s.shared, (el) => el.child(this.badge("⇄ compartilhada", SHARED, false))))
      // Dá para usar nas duas IAs? Heurística pelos sinais encontrados no SKILL.md.
      .child(this.badge(comp.text, comp.color, false, { id: `cp-${key}`, tip: comp.tip }))
      .child(div().text_size(13).text_color(t.foreground).child(desc || "(sem descrição)"))
      .when(opened && s.sinais.length > 0, (el) => el.child(div().text_size(12).text_color(t.dim).child(`Sinais de uma IA só: ${s.sinais.join(", ")}`)))
      .when(opened, (el) => el.child(h_flex().gap(8).items_center().pt(4)
        .child(div().id(`op-${key}`).flex_none().px(8).h(26).flex().items_center().rounded(4).border(1).border_color(t.border).text_size(13).cursor_pointer()
          .hover((e) => e.border_color(t.accent)).on_click((_e, cx) => { cx.stop_propagation(); this.openFolder(s.path); }).child("📂 Abrir pasta"))
        .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.dim).child(this.folderOf(s.path)))));
  }

  render(cx) {
    const t = theme();
    const list = this.skills.filter((s) => this.matches(s));
    const rows = list.slice(0, this.shown).map((s) => this.row(s, t));
    const body = this.loading ? [div().px(12).py(6).text_size(14).text_color(t.dim).child("Abrindo o grimório…")]
      : this.error ? [div().px(12).py(6).text_size(14).text_color(t.ansi1).child(this.error)]
      : [...rows,
         ...(list.length > this.shown ? [div().id("sk-more").flex_none().px(14).py(6).text_size(14).text_color(t.accent).cursor_pointer()
           .on_click((_e, cx) => { this.shown += PAGE; cx.notify(); }).child(`ver mais (${list.length - this.shown})`)] : []),
         ...(!list.length ? [div().px(14).py(6).text_size(14).text_color(t.dim).child("Nenhuma skill encontrada.")] : [])];
    return v_flex().size_full().min_h(0).relative().font_family(FONT).text_size(13).text_color(t.foreground).bg(t.chrome)
      .child(salao())
      .child(h_flex().h(42).flex_none().px(12).gap(8).items_center().border_b(1).border_color(t.border)
        .child(div().flex_1().text_size(18).text_color(t.accent).child("📖 Grimório de Skills"))
        .child(div().id("sk-refresh").flex_none().px(6).rounded(3).text_size(18).text_color(t.dim).tooltip("Reler as skills instaladas")
          .hover((e) => e.bg(t.hover).text_color(t.foreground)).on_click((_e, cx) => this.scan(cx)).child("↻")))
      .child(v_flex().flex_none().px(10).py(6).gap(6)
        .child(Input.new(this.search).h(34).px(8).border(1).border_color(t.accent).bg(`${t.background}cc`).text_size(15).text_color(t.foreground))
        .child(h_flex().gap(6).items_center().flex_wrap().children(FILTERS.map((f) => this.chip(f, t))))
        .child(div().id("sk-auto").flex_none().text_size(12).cursor_pointer().text_color(this.auto ? "#d9b36a" : t.dim)
          .tooltip(this.auto
            ? "Ligada nesta máquina: skills pessoais novas vão para a central da guilda e as ✓ são ligadas nas duas IAs. Clique para desligar."
            : "Desligada: o Grimório só mostra as skills e plugins que você já tem; nada é movido nem ligado sozinho. Clique para ligar nesta máquina.")
          .hover((e) => e.text_color(t.foreground))
          .on_click((_e, cx) => this.scan(cx, true, ["--auto", this.auto ? "off" : "on"]))
          .child(`📚 Central automática: ${this.auto ? "ligada" : "desligada"}`)))
      .child(v_flex().flex_1().min_h(0).py(4).overflow_y_scrollbar().mode("always").children(body));
  }
}
