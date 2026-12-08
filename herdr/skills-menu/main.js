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
const USO = `${HOME}/mods/skills-menu/uso.mjs`;
// Folha do "quando usar" (regras/skills-uso.md da base): verde = confirmado pela pessoa; amarela = sugerido pelo Jev,
// falta revisar (já conta nas recomendações); branca = vazio (fica fora das recomendações).
const FOLHAS = {
  verde: { icon: "🍃", color: "#4fd18b", tip: "Uso confirmado por você" },
  amarela: { icon: "🍂", color: "#e0b341", tip: "Uso sugerido pelo Jev: falta revisar (já conta nas recomendações)" },
  branca: { icon: "⬜", color: "#9a9aa8", tip: "Sem uso definido: fica fora das recomendações" },
};
const CAMPOS_USO = [
  ["quando", "Quando usar", "Ex.: tarefas de código; quer a menor mudança que resolve"],
  ["naoQuando", "Quando não usar", "Ex.: textos, documentos, pesquisa"],
  ["tipos", "Tipos", "task, estudo, analise, correcao, melhoria (separe por vírgula)"],
  ["areas", "Áreas", "codigo, revisao, documentos, design, diagrama, dados, pesquisa, web, ensino, skills, planejamento"],
  ["palavras", "Palavras-chave", "refatorar, bug, simplificar (separe por vírgula)"],
];
const BG = "mods/skills-menu/bg.svg";
const PAGE = 30;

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
  { id: "semfolha", label: "⬜ Sem folha" },
];

export default class Grimorio extends View {
  init(_props, cx) {
    this.skills = [];
    this.loading = true;
    this.error = null;
    this.filter = "all";
    this.shown = {};
    this.open = new Set();
    // Grupos abertos (por plugin/origem), lembrados entre aberturas. Começam fechados.
    try { this.groups = new Set(JSON.parse(localStorage.getItem("grupos") || "[]")); } catch { this.groups = new Set(); }
    this.search = InputState.new({ placeholder: "Buscar skill… (nome ou descrição)" });
    this.search.on("change", (_e, cx) => { this.shown = {}; cx.notify(); });
    // Editor do "quando usar": um aberto por vez, campos reaproveitados.
    this.editing = null;
    this.usoInputs = Object.fromEntries(CAMPOS_USO.map(([k, , ph]) => [k, InputState.new({ placeholder: ph })]));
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
    // O HERDR não informa o sistema como o Node (process.platform): reconhece o Windows pelo caminho (C:... ou \servidor...).
    const win = /^[A-Za-z]:[\\/]|^\\\\/.test(String(path));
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

  // Abre o editor do uso da skill, preenchido com o que já existe (ou com a descrição do autor, se vazia).
  editar(s, key, cx) {
    if (this.editing?.key === key) { this.editing = null; cx.notify(); return; }
    const u = s.uso ?? {};
    const v = { quando: u.quando ?? "", naoQuando: u.naoQuando ?? "", tipos: (u.tipos ?? []).join(", "), areas: (u.areas ?? []).join(", "), palavras: (u.palavras ?? []).join(", ") };
    for (const [k] of CAMPOS_USO) this.usoInputs[k].set_value(v[k]);
    this.editing = { key, name: s.name };
    this.open.add(key);
    cx.notify();
  }

  // Roda o uso.mjs (salvar ou sugerir) e relê o Grimório.
  usar(args, titulo, cx, timeout = 120000) {
    if (this.busy) return;
    this.busy = true;
    if (args[0] === "sugerir") notify({ title: "🔮 Consultando o Jev", body: titulo, level: "info" });
    cx.spawn(async (cx) => {
      try {
        const r = await exec("node", [USO, ...args], { timeout });
        const out = JSON.parse(r.stdout || "{}");
        if (!out.ok) throw new Error(out.error || "falhou");
        if (args[0] === "salvar") { this.editing = null; notify({ title: `🍃 Uso de ${args[1]} confirmado`, body: "Gravado em regras/skills-uso.md.", level: "success" }); }
        else notify({ title: `🍂 ${out.gravadas.length} sugestão(ões) do Jev`, body: [out.gravadas.join(", "), ...out.erros].filter(Boolean).join(" · ").slice(0, 300) || "Nada novo para sugerir.", level: out.erros.length ? "warning" : "success" });
      } catch (e) { notify({ title: "Não consegui gravar o uso", body: String(e.message ?? e).slice(0, 300), level: "error" }); }
      this.busy = false;
      this.scan(cx, true);
    });
  }

  confirmar(cx) {
    const v = Object.fromEntries(CAMPOS_USO.map(([k]) => [k, this.usoInputs[k].value().trim()]));
    this.usar(["salvar", this.editing.name, v.quando, v.naoQuando, v.tipos, v.areas, v.palavras], "", cx);
  }

  // Lote: só as skills sem folha que não são de plugin (as de plugin, uma a uma pela linha).
  semFolhaLote() {
    return [...new Set(this.skills.filter((s) => s.folha === "branca" && s.origem !== "plugin" && s.estado !== "desativada").map((s) => s.name))];
  }

  editor(s, key, t) {
    const branca = s.folha === "branca";
    return v_flex().gap(4).mt(2).p(6).rounded(3).border(1).border_color(`${t.accent}88`).bg(`${t.background}cc`)
      .children(CAMPOS_USO.map(([k, label]) => h_flex().gap(6).items_center()
        .child(div().flex_none().w(112).text_size(12).text_color(t.dim).child(label))
        .child(Input.new(this.usoInputs[k]).flex_1().h(26).px(6).border(1).border_color(t.border).bg(`${t.background}ee`).text_size(13).text_color(t.foreground))))
      .child(h_flex().gap(6).items_center().flex_wrap().pt(2)
        .child(this.badge("✓ Confirmar", FOLHAS.verde.color, true, { id: `uc-${key}`, tip: "Grava em regras/skills-uso.md com folha verde", onClick: (cx) => this.confirmar(cx) }))
        .when(branca, (el) => el.child(this.badge("🔮 Sugerir com o Jev", "#c58bff", false, { id: `us-${key}`, tip: "O Jev classifica tipos e áreas; o texto vem da descrição do autor (folha amarela)", onClick: (cx) => { this.editing = null; this.usar(["sugerir", s.name], s.name, cx); } })))
        .child(this.badge("Cancelar", t.dim, false, { id: `ux-${key}`, onClick: (cx) => { this.editing = null; cx.notify(); } })));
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
    if (f === "semfolha" && s.folha !== "branca") return false;
    return true;
  }

  matches(s) {
    if (!this.matchesFilter(s, this.filter)) return false;
    const q = this.search.value().trim().toLowerCase();
    return !q || s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q) || s.plugin.toLowerCase().includes(q) || (s.uso?.quando ?? "").toLowerCase().includes(q);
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
    return div().id(`f-${f.id}`).flex_none().px(7).h(24).flex().items_center().rounded(4).border(1).text_size(12).cursor_pointer()
      .border_color(on ? t.accent : t.border).text_color(on ? "#10101a" : t.foreground).bg(on ? t.accent : `${t.background}99`)
      .on_click((_e, cx) => { this.filter = f.id; this.shown = {}; cx.notify(); })
      .child(`${f.label} ${this.count(f.id)}`);
  }

  // Grupo de cada skill: o plugin de onde vem, a central da guilda ou as pessoais de cada IA.
  groupOf(s) {
    if (s.origem === "plugin") return { key: `p:${s.plugin}`, icon: "🧩", title: s.plugin, order: 2 };
    if (s.central) return { key: "central", icon: "📚", title: "Central da guilda", order: 0 };
    const ai = AIS[s.ai] ?? AIS.agents;
    return { key: `pess:${s.ai}`, icon: "✋", title: `Pessoais · ${ai.label}`, order: 1 };
  }

  toggleGroup(key, cx) {
    this.groups.has(key) ? this.groups.delete(key) : this.groups.add(key);
    try { localStorage.setItem("grupos", JSON.stringify([...this.groups])); } catch {}
    cx.notify();
  }

  group(g, items, t, forceOpen) {
    const open = forceOpen || this.groups.has(g.key);
    const ais = [...new Set(items.map((s) => s.ai))].map((k) => AIS[k] ?? AIS.agents);
    const limit = this.shown[g.key] ?? PAGE;
    return v_flex().id(`g-${g.key}`).flex_none().mx(10).mb(6).rounded(4).border(1).border_color(open ? `${t.accent}aa` : t.border)
      .bg(`${t.background}dd`)
      .child(h_flex().id(`gh-${g.key}`).h(34).px(10).gap(8).items_center().cursor_pointer().hover((e) => e.bg(t.hover))
        .on_click((_e, cx) => this.toggleGroup(g.key, cx))
        .child(div().flex_none().w(12).text_size(12).text_color(t.dim).child(open ? "▾" : "▸"))
        .child(div().flex_none().text_size(15).child(g.icon))
        .child(div().flex_1().min_w(0).truncate().text_size(15).text_color(t.foreground).child(g.title))
        .children(ais.map((ai) => div().flex_none().w(8).h(8).rounded(4).bg(ai.color)))
        .child(div().flex_none().px(6).rounded(3).bg(`${t.accent}33`).text_size(12).text_color(t.accent).child(String(items.length))))
      .when(open, (el) => el.child(v_flex().pb(4).border_t(1).border_color(t.border)
        .children(items.slice(0, limit).map((s) => this.row(s, t)))
        .when(items.length > limit, (el) => el.child(div().id(`more-${g.key}`).px(14).py(4).text_size(12).text_color(t.accent).cursor_pointer()
          .on_click((_e, cx) => { cx.stop_propagation(); this.shown[g.key] = limit + PAGE; cx.notify(); }).child(`ver mais (${items.length - limit})`)))));
  }

  // Linha curta: IA, nome e ícones de estado. Ao clicar abre descrição, compatibilidade e ações.
  row(s, t) {
    const key = `${s.ai}-${s.path}`;
    const opened = this.open.has(key);
    const folha = FOLHAS[s.folha] ?? FOLHAS.branca;
    const editando = this.editing?.key === key;
    const ai = AIS[s.ai] ?? AIS.agents;
    const target = this.shareTarget(s);
    const desativada = s.estado === "desativada";
    const comp = COMPAT[s.portabilidade] ?? COMPAT.universal;
    const compTip = s.portabilidade === "universal" ? comp.tipBase : `${comp.tipBase}: ${s.sinais.join(", ")}`;
    const icons = [
      s.shared ? ["⇄", SHARED, "Já está nas duas IAs"] : null,
      s.portabilidade !== "universal" ? ["⚠", "#ffb347", comp.text.replace("⚠ ", "")] : null,
      desativada ? ["⊘", t.dim, "Desativada"] : null,
      s.pendente ? ["⏳", "#d9b36a", "Pendente de aprovação"] : null,
      s.uso?.traduzir ? ["🌐", "#5ad1d1", "Uso ainda no idioma do autor: a próxima IA que abrir uma missão traduz para o seu idioma"] : null,
    ].filter(Boolean);
    return v_flex().id(`sk-${key}`).flex_none().mx(6).mt(3).rounded(3)
      .bg(opened ? `${t.surface}ee` : "#00000000").border_l(3).border_color(ai.color)
      .child(h_flex().id(`sr-${key}`).h(28).px(8).gap(8).items_center().cursor_pointer().hover((e) => e.bg(t.hover))
        .on_click((_e, cx) => { opened ? this.open.delete(key) : this.open.add(key); cx.notify(); })
        .child(div().flex_none().w(46).text_size(11).text_color(ai.color).child(ai.label))
        .child(div().id(`fo-${key}`).flex_none().text_size(13).cursor_pointer().tooltip(`${folha.tip} · clique para editar`)
          .on_click((_e, cx) => { cx.stop_propagation(); this.editar(s, key, cx); }).child(folha.icon))
        .child(div().flex_1().min_w(0).truncate().text_size(14).text_color(desativada ? t.dim : t.foreground).child(s.name))
        .children(icons.map(([i, c, tip], n) => div().id(`ic-${key}-${n}`).flex_none().text_size(13).text_color(c).tooltip(tip).child(i)))
        .child(div().flex_none().text_size(12).text_color(t.dim).child(opened ? "▾" : "▸")))
      .when(opened, (el) => el.child(v_flex().px(10).pb(8).pt(2).gap(6)
        .child(div().text_size(13).text_color(t.foreground).child(s.description || "(sem descrição)"))
        .when(Boolean(s.uso) && !editando, (el) => el.child(v_flex().gap(1).pl(6).border_l(2).border_color(folha.color)
          .child(div().text_size(12).text_color(folha.color).child(`${folha.icon} Quando usar: ${s.uso.quando || "—"}`))
          .when(Boolean(s.uso.naoQuando), (el) => el.child(div().text_size(12).text_color(t.dim).child(`Quando não usar: ${s.uso.naoQuando}`)))
          .child(div().text_size(12).text_color(t.dim).child(`Tipos: ${s.uso.tipos.join(", ") || "—"} · Áreas: ${s.uso.areas.join(", ") || "—"}`))))
        .when(editando, (el) => el.child(this.editor(s, key, t)))
        .child(h_flex().gap(6).items_center().flex_wrap()
          .child(this.badge(comp.text, comp.color, false, { id: `cp-${key}`, tip: compTip }))
          .when(s.central, (el) => el.child(this.badge("📚 central", "#d9b36a", false, { id: `ce-${key}`, tip: "Guardada na central da guilda; as IAs usam links para ela" })))
          .when(s.shared, (el) => el.child(this.badge("⇄ nas duas IAs", SHARED, false))))
        .child(h_flex().gap(6).items_center().flex_wrap()
          .when(Boolean(target), (el) => el.child(this.badge(`${s.central && s.portabilidade !== "universal" ? "⏳ aprovar no" : "⇄ usar no"} ${AIS[target]?.label}`, AIS[target]?.color, true, {
            id: `sh-${key}`, tip: s.central ? (s.portabilidade === "universal" ? "Cria o link na outra IA" : "Usa recursos de uma IA só: aprove para criar o link na outra IA") : s.origem === "pessoal" ? "Cria um link: as duas IAs usam a mesma skill" : "Copia a skill para a outra IA",
            onClick: (cx) => this.share(s, target, cx) })))
          .when(Boolean(s.estado), (el) => el.child(this.badge(desativada ? "Reativar" : "Desativar", ai.color, false, {
            id: `toggle-${key}`, tip: `${desativada ? "Reativa" : "Desativa"} a skill no ${ai.label}`,
            onClick: (cx) => this.scan(cx, true, [desativada ? "--reativar" : "--desativar", s.nomeCentral, s.ai]) })))
          .child(this.badge(editando ? "✎ Fechar editor" : `${folha.icon} ${s.folha === "verde" ? "Editar uso" : s.folha === "amarela" ? "Revisar uso" : "Definir uso"}`, folha.color, false, { id: `ue-${key}`, tip: folha.tip, onClick: (cx) => this.editar(s, key, cx) }))
          .child(this.badge("📂 Abrir pasta", t.dim, false, { id: `op-${key}`, tip: this.folderOf(s.path), onClick: () => this.openFolder(s.path) })))));
  }

  render(cx) {
    const t = theme();
    const list = this.skills.filter((s) => this.matches(s));
    const searching = this.search.value().trim() !== "";
    const lote = this.semFolhaLote();
    const byGroup = new Map();
    for (const s of list) {
      const g = this.groupOf(s);
      if (!byGroup.has(g.key)) byGroup.set(g.key, { g, items: [] });
      byGroup.get(g.key).items.push(s);
    }
    const groups = [...byGroup.values()].sort((x, y) => x.g.order - y.g.order || x.g.title.localeCompare(y.g.title));
    for (const x of groups) x.items.sort((p, q) => p.name.localeCompare(q.name));
    const rows = groups.map(({ g, items }) => this.group(g, items, t, searching));
    const body = this.loading ? [div().px(12).py(6).text_size(14).text_color(t.dim).child("Abrindo o grimório…")]
      : this.error ? [div().px(12).py(6).text_size(14).text_color(t.ansi1).child(this.error)]
      : [...rows,
         ...(!list.length ? [div().px(14).py(6).text_size(14).text_color(t.dim).child("Nenhuma skill encontrada.")] : [])];
    return v_flex().size_full().min_h(0).relative().font_family(FONT).text_size(13).text_color(t.foreground).bg(t.chrome)
      .child(salao())
      .child(h_flex().h(42).flex_none().px(12).gap(8).items_center().border_b(1).border_color(t.border)
        .child(div().flex_1().text_size(18).text_color(t.accent).child("📖 Grimório de Skills"))
        .when(lote.length > 0, (el) => el.child(div().id("sk-lote").flex_none().px(7).h(26).flex().items_center().rounded(4).border(1).border_color("#c58bff")
          .text_size(12).text_color("#c58bff").cursor_pointer().hover((e) => e.bg(t.hover))
          .tooltip(`O Jev classifica (tipos e áreas) as ${lote.length} skills sem folha que não são de plugin: uma chamada por skill. As de plugin, uma a uma pela linha.`)
          .on_click((_e, cx) => this.usar(["sugerir"], `${lote.length} skills sem folha`, cx, 600000)).child(`🔮 Sugerir em lote (${lote.length})`)))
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
