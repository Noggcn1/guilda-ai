// Salão da Guilda: o quadro de missões da guilda (<pasta da guilda>/tarefas), com fundo,
// nomes de jogo e a mesma fonte do terminal. As regras do quadro estão no AGENTS.md da guilda.

import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { appHome, exec, run, theme, checking, notify } from "herdr";

const FONT = "PxPlus IBM VGA 8x16"; // a fonte do terminal (prompt)
const HOME = appHome();
const BOARD = `${HOME}/mods/guild-menu/board.mjs`;
const BG = "mods/guild-menu/bg.svg";
// Sede da guilda: tarefas, regras e contexto compartilhado (ver AGENTS.md lá dentro).
const GUILDA = "__GUILDA_DIR__";
const COLUMNS = [
  { id: "pendentes", label: "MISSÕES ABERTAS" },
  { id: "em-andamento", label: "EM CAMPANHA" },
  { id: "concluidas", label: "VITÓRIAS" },
];
const DONE_SHOWN = 5;
// Os ids ficam iguais aos da frontmatter (tipo:); só os nomes mudam.
const KINDS = [
  { id: "task", label: "Missão", short: "Missão" },
  { id: "correcao", label: "Reparo", short: "Reparo" },
  { id: "melhoria", label: "Aprimoramento", short: "Aprimor." },
  { id: "estudo", label: "Exploração", short: "Explor." },
  { id: "analise", label: "Reconhecimento", short: "Reconh." },
];
const KIND = Object.fromEntries(KINDS.map((k) => [k.id, k]));

export default class Salao extends View {
  init(_props, cx) {
    this.loading = true;
    this.open = new Set();      // seções recolhidas (começa tudo aberto)
    this.board = null;
    this.boardError = null;
    this.boardType = "task";
    this.boardProject = "";     // projeto da nova missão ("" = só da guilda)
    this.delegating = null;     // arquivo com o menu de herói aberto
    this.allDone = false;
    this.boardInput = InputState.new({ placeholder: "Nova missão… (Enter forja)" });
    this.boardInput.on("submit", (_e, cx) => this.addBoard(cx));
    if (checking()) { this.loading = false; return; }
    this.refresh(cx);
    cx.timer.every(15000, (cx) => this.refresh(cx));
  }

  refresh(cx) {
    cx.spawn(async (cx) => { await this.loadBoard(); this.loading = false; cx.notify(); });
  }

  async board_(args) {
    const r = await exec("node", [BOARD, ...args], { timeout: 20000 });
    const out = JSON.parse(r.stdout || "{}");
    if (!out.ok) throw new Error(out.error || "falhou");
    return out;
  }

  async loadBoard() {
    try { this.board = await this.board_(["list"]); this.boardError = null; }
    catch (e) { this.boardError = `Não consegui ler ${GUILDA}: ${e.message ?? e}`; }
  }

  addBoard(cx) {
    const title = this.boardInput.value().trim();
    if (!title) return;
    cx.spawn(async (cx) => {
      try {
        await this.board_(["add", title, this.boardType, this.boardProject]);
        this.boardInput.set_value("");
        await this.loadBoard();
      } catch (e) { notify({ title: "Não consegui forjar a missão", body: String(e.message ?? e), level: "error" }); }
      cx.notify();
    });
  }

  moveBoard(file, to, cx) {
    cx.spawn(async (cx) => {
      try { await this.board_(["move", file, to]); await this.loadBoard(); }
      catch (e) { notify({ title: "Não consegui mover a missão", body: String(e.message ?? e), level: "error" }); }
      cx.notify();
    });
  }

  // Abre uma aba na sede da guilda com a IA já recebendo a missão (ela segue o AGENTS.md).
  delegate(task, agent) {
    this.delegating = null;
    const prompt = `Pegue a tarefa tarefas/${task.status}/${task.file} seguindo o AGENTS.md desta pasta: mova para em-andamento, registre o andamento e preencha o Resultado ao concluir.`;
    run("tab.new", { folder: GUILDA, argv: [agent, prompt], name: [...task.titulo].slice(0, 24).join("") });
  }

  // Preparação: abre a IA na sede para reunir contexto da missão ainda aberta (sem começar a campanha).
  map(task, agent) {
    this.delegating = null;
    const prompt = `Vamos mapear a missão tarefas/${task.status}/${task.file} ANTES de começar. Leia o AGENTS.md, regras/, contexto/decisoes.md e os resumos recentes em sessoes/, depois o arquivo da missão. Faça perguntas para entender o cenário e junte contexto comigo. Não execute a missão, não mova o arquivo e não preencha o agente: ela continua em pendentes. Ao final, registre o que ficou combinado numa seção "## Contexto" do arquivo (ajustando Objetivo e Critérios de pronto se preciso) e uma linha em Andamento.`;
    run("tab.new", { folder: GUILDA, argv: [agent, prompt], name: ("Mapa: " + task.titulo).slice(0, 24) });
  }

  // Abre o arquivo da missão (ou a pasta) no programa padrão do sistema.
  openPath(path) {
    if (typeof path !== "string" || !path.startsWith(GUILDA)) return;
    const win = typeof process !== "undefined" ? process.platform === "win32" : true;
    exec(win ? "explorer" : "xdg-open", [path]).catch(() => {});
  }

  toggle(key, cx) {
    this.open.has(key) ? this.open.delete(key) : this.open.add(key);
    cx.notify();
  }

  chip(id, text, on, t, onClick) {
    return div().id(id).flex_none().px(8).h(26).flex().items_center().border(1)
      .border_color(on ? t.accent : t.border).text_color(on ? t.accent : t.foreground).text_size(14)
      .bg(on ? `${t.accent}22` : `${t.background}99`)
      .cursor_pointer().hover((s) => s.border_color(t.accent).text_color(t.accent))
      .on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); }).child(text);
  }

  boardRows(t) {
    const key = "__board";
    const opened = !this.open.has(key);
    const b = this.board;
    const head = h_flex().id("board-head").flex_none().h(34).px(10).gap(8).items_center().cursor_pointer()
      .hover((el) => el.bg(t.hover)).on_click((_e, cx) => this.toggle(key, cx))
      .child(svg(`mods/workspace-chrome/chevron-${opened ? "down" : "right"}.svg`).size(13).flex_none())
      .child(div().flex_1().text_size(15).text_color(t.accent).child("QUADRO DE MISSÕES"))
      .child(div().id("board-folder").flex_none().px(5).rounded(3).text_size(15).text_color(t.dim).tooltip(`Abrir a pasta da guilda (${GUILDA})`)
        .hover((el) => el.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => { cx.stop_propagation(); this.openPath(GUILDA); }).child("📂"));
    if (!opened) return [head];
    if (this.boardError) return [head, div().px(14).py(4).text_size(14).text_color(t.ansi1).child(this.boardError)];
    const input = v_flex().id("board-new").flex_none().px(10).py(4).gap(6)
      .child(Input.new(this.boardInput).h(34).px(8).border(1).border_color(t.accent).bg(`${t.background}cc`).text_size(15).text_color(t.foreground))
      .child(h_flex().gap(6).items_center().flex_wrap()
        .children(KINDS.map((k) => this.chip(`bt-${k.id}`, k.label, this.boardType === k.id, t, (cx) => { this.boardType = k.id; cx.notify(); }))))
      .when((b?.projetos ?? []).length > 0, (el) => el.child(h_flex().gap(6).items_center().flex_wrap()
        .child(div().text_size(14).text_color(t.dim).child("Projeto:"))
        .children(["", ...b.projetos].map((p) => this.chip(`bp-${p || "guilda"}`, p || "Guilda", this.boardProject === p, t, (cx) => { this.boardProject = p; cx.notify(); })))))
      .child(h_flex().items_center().child(div().flex_1()).child(this.chip("board-add", "⚒ Forjar missão", false, t, (cx) => this.addBoard(cx))));
    const columns = COLUMNS.flatMap((col) => {
      const all = b?.[col.id] ?? [];
      const shown = col.id === "concluidas" && !this.allDone ? all.slice(0, DONE_SHOWN) : all;
      const color = col.id === "em-andamento" ? t.ansi4 : col.id === "concluidas" ? t.ansi2 : t.ansi3;
      const title = h_flex().flex_none().px(10).pt(10).pb(2).gap(8).items_center()
        .child(div().size(9).flex_none().bg(color))
        .child(div().flex_1().text_size(14).text_color(t.dim).child(`${col.label} (${all.length})`));
      const rows = shown.flatMap((task) => this.taskRows(task, color, t));
      if (col.id === "concluidas" && all.length > DONE_SHOWN) {
        rows.push(div().id("done-more").flex_none().pl(26).py(3).text_size(14).text_color(t.dim).cursor_pointer()
          .hover((el) => el.text_color(t.foreground)).on_click((_e, cx) => { this.allDone = !this.allDone; cx.notify(); })
          .child(this.allDone ? "mostrar menos" : `ver todas (${all.length})`));
      }
      if (!all.length) rows.push(div().flex_none().pl(26).py(2).text_size(14).text_color(t.dim).child("—"));
      return [title, ...rows];
    });
    return [head, input, ...columns];
  }

  taskRows(task, color, t) {
    const kind = KIND[task.tipo];
    const act = (id, text, tip, fn) => div().id(`${id}-${task.file}`).flex_none().px(5).rounded(3).text_size(15).text_color(t.dim)
      .tooltip(tip).hover((el) => el.bg(t.hover).text_color(t.foreground))
      .on_click((_e, cx) => { cx.stop_propagation(); fn(cx); }).child(text);
    const menu = (mode) => (cx) => { const d = this.delegating; this.delegating = d && d.file === task.file && d.mode === mode ? null : { file: task.file, mode }; cx.notify(); };
    const actions = task.status === "pendentes"
      ? [act("map", "🗺", "Mapear com uma IA (reunir contexto antes da campanha)", menu("mapa")),
         act("start", "▶", "Partir em campanha", (cx) => this.moveBoard(task.file, "em-andamento", cx))]
      : task.status === "em-andamento"
        ? [act("back", "↩", "Voltar ao quadro", (cx) => this.moveBoard(task.file, "pendentes", cx)),
           act("done", "✓", "Missão cumprida", (cx) => this.moveBoard(task.file, "concluidas", cx))]
        : [act("reopen", "↺ Reabrir", "Reabrir a missão (ainda precisa de ajustes)", (cx) => this.moveBoard(task.file, "em-andamento", cx))];
    if (task.status !== "concluidas") {
      actions.unshift(act("delegate", "⚔", "Enviar um herói (IA)", menu("campanha")));
    }
    const row = h_flex().id(`task-${task.file}`).flex_none().pl(20).pr(8).py(4).gap(8).items_center().cursor_pointer()
      .hover((el) => el.bg(t.hover)).tooltip("Abrir o pergaminho da missão")
      .on_click(() => this.openPath(task.path))
      .child(div().size(7).flex_none().bg(color))
      .child(div().flex_1().min_w(0).truncate().text_size(15).text_color(task.status === "concluidas" ? t.dim : t.foreground).child(task.titulo))
      .children(actions);
    // Segunda linha: tipo, projeto (só o nome) e a IA que pegou (dourado).
    const projeto = (task.projeto ?? "").split(/[\\/]/).filter(Boolean).pop();
    const GOLD = "#f2c14e";
    const info = (Boolean(kind) && kind.id !== "task") || projeto || task.agente
      ? h_flex().flex_none().pl(35).pr(8).pb(3).gap(6).items_center()
          .when(Boolean(kind) && kind.id !== "task", (el) => el.child(div().flex_none().px(4).border(1).border_color(t.accent).text_size(12).text_color(t.accent).child(kind.short)))
          .when(Boolean(projeto), (el) => el.child(div().flex_none().px(4).border(1).border_color(t.dim).text_size(12).text_color(t.dim).child(projeto)))
          .when(Boolean(task.agente), (el) => el.child(div().flex_none().text_size(13).text_color(GOLD).child(`⚔ ${task.agente}`)))
      : null;
    const rows = info ? [row, info] : [row];
    if (this.delegating?.file !== task.file) return rows;
    const go = this.delegating.mode === "mapa" ? (a) => this.map(task, a) : (a) => this.delegate(task, a);
    return [...rows, h_flex().id(`deleg-${task.file}`).flex_none().pl(32).pr(8).py(4).gap(6).items_center()
      .child(div().text_size(14).text_color(t.dim).child(this.delegating.mode === "mapa" ? "Mapear com:" : "Herói:"))
      .child(this.chip(`dc-${task.file}`, "Claude", false, t, () => go("claude")))
      .child(this.chip(`dx-${task.file}`, "Codex", false, t, () => go("codex")))];
  }

  render(cx) {
    const t = theme();
    const body = this.loading ? [div().px(12).py(6).text_size(14).text_color(t.dim).child("Abrindo o salão…")] : this.boardRows(t);
    return v_flex().size_full().min_h(0).relative().font_family(FONT).text_size(15).text_color(t.foreground).bg(t.chrome)
      .child(image(BG).absolute().inset_0().size_full().opacity(0.55))
      .child(h_flex().h(42).flex_none().px(12).gap(8).items_center().border_b(1).border_color(t.border)
        .child(div().flex_1().text_size(18).text_color(t.accent).child("⚔ Salão da Guilda")))
      .child(v_flex().flex_1().min_h(0).py(4).gap(1).overflow_y_scrollbar().mode("always").children(body));
  }
}
