// Salão da Guilda: o quadro de missões da guilda (<pasta da guilda>/tarefas), com fundo,
// nomes de jogo e a mesma fonte do terminal. As regras do quadro estão no AGENTS.md da guilda.

import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { salao } from "./salao.js";
import { agents, appHome, exec, hc, readTextFile, run, theme, checking, notify, writeTextFile } from "herdr";

// Nome da aba que a guilda abre para uma missão (serve para achar a IA que já está nela).
// Abas abertas para missões (nome da aba → missão, IA e dificuldade de quando abriu). O cartão do
// herói lê este arquivo para travar o seletor de modelo; o salão o usa para subir o nível.
const MISSOES = `${appHome()}/data/guild-menu/missoes-abertas.json`;
const tabName = (task) => [...task.titulo].slice(0, 24).join("");

const FONT = "Cascadia Mono"; // legível; a VGA pixelada cansava a leitura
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
const GOLD = "#f2c14e";
// Pergaminho: cada missão é um cartão de papel com tinta marrom.
const PAPER = "#f3e8c8", PAPER_DONE = "#d2c5a2", INK = "#24170a", INK_DIM = "#66512f", EDGE = "#8b6b3d", GOLD_INK = "#7d5000", STAR = "#b07a00";
// Forma da missão: cada uma com a sua cor (c = no pergaminho, bright = no fundo escuro).
const FORMS = [
  { id: "missao", label: "Solo", icon: "⚔", c: "#1f5f9e", bright: "#5aa9ff" },
  { id: "dungeon", label: "Dungeon", icon: "🏰", c: "#7a2fa6", bright: "#c58bff" },
  { id: "suporte", label: "Suporte", icon: "🤝", c: "#1f7a48", bright: "#4fd18b" },
];
const FORM = Object.fromEntries(FORMS.map((f) => [f.id, f]));
// Os ids ficam iguais aos da frontmatter (tipo:); só os nomes mudam.
const KINDS = [
  { id: "task", label: "Missão", icon: "📜", short: "Missão" },
  { id: "correcao", label: "Reparo", icon: "🔧", short: "Reparo" },
  { id: "melhoria", label: "Aprimoramento", icon: "✨", short: "Aprimor." },
  { id: "estudo", label: "Exploração", icon: "🧭", short: "Explor." },
  { id: "analise", label: "Reconhecimento", icon: "🔍", short: "Reconh." },
];
const KIND = Object.fromEntries(KINDS.map((k) => [k.id, k]));

// Abre a IA no nível certo pela dificuldade da missão (tabela "Dificuldade → modelo e fluxo" do AGENTS.md):
// tarefa simples usa modelo leve e menos esforço, gastando menos tokens. Sem dificuldade, usa o padrão da IA.
function nivel(d) {
  return { model: d === 1 ? "haiku" : d <= 3 ? "sonnet" : "opus", effort: d <= 2 ? "low" : d === 3 ? "medium" : "high" };
}
function heroArgv(agent, task, prompt) {
  const d = task?.dificuldade || 0;
  if (!d) return [agent, prompt];
  const { model, effort } = nivel(d);
  if (agent === "claude") return ["claude", "--model", model, "--effort", effort, prompt];
  if (agent === "codex") return ["codex", "-c", `model_reasoning_effort="${effort}"`, prompt];
  return [agent, prompt];
}

export default class Salao extends View {
  init(_props, cx) {
    this.loading = true;
    // Grupos recolhidos (lembrado entre aberturas); por padrão só as Vitórias começam recolhidas.
    let fechados = ["concluidas"];
    try { const v = JSON.parse(localStorage.getItem("recolhidos")); if (Array.isArray(v)) fechados = v; } catch {}
    this.open = new Set(fechados);
    this.board = null;
    this.boardError = null;
    this.boardType = "task";
    this.boardProject = "";     // projeto da nova missão ("" = só da guilda)
    this.boardLevel = 3;        // dificuldade da nova missão (1 a 5 estrelas)
    this.boardForm = "missao";  // missao | dungeon | suporte
    this.paraInput = InputState.new({ placeholder: "Apoio para quem? (nome da pessoa)" });
    this.renaming = null;       // arquivo da missão sendo renomeada
    this.renameInput = InputState.new({ placeholder: "Novo nome… (Enter salva)" });
    this.renameInput.on("submit", (_e, cx) => this.saveRename(cx));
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
    catch (e) { this.boardError = `Não consegui ler ${GUILDA}: ${e.message ?? e}`; return; }
    await this.subirNivel().catch(() => {});
  }

  async lerMissoes() {
    const text = await readTextFile(MISSOES).catch(() => null);
    let m = {};
    try { m = JSON.parse(text) ?? {}; } catch {}
    return { text, m };
  }

  async gravarMissoes(muda) {
    for (let i = 0; i < 3; i++) {
      const { text, m } = await this.lerMissoes();
      muda(m);
      // Esquece abas que já fecharam.
      const vivas = new Set(agents().map((a) => a.tab_name));
      for (const k of Object.keys(m)) if (!vivas.has(k) && Date.now() - (m[k].aberta ?? 0) > 60000) delete m[k];
      try { await writeTextFile(MISSOES, JSON.stringify(m, null, 2) + "\n", text); return; } catch {}
    }
  }

  abrirMissao(task, agent, nome, argv) {
    run("tab.new", { folder: GUILDA, argv, name: nome });
    this.gravarMissoes((m) => { m[nome] = { file: task.file, agente: agent, dificuldade: task.dificuldade || 0, aberta: Date.now() }; }).catch(() => {});
  }

  // A IA subiu a dificuldade (pedido mais aprofundado): a aba do Claude troca para o modelo e o
  // nível maiores na mesma conversa; a do Codex é avisada para reabrir pelo Herói.
  async subirNivel() {
    const { m } = await this.lerMissoes();
    const tarefas = [...(this.board?.["pendentes"] ?? []), ...(this.board?.["em-andamento"] ?? [])];
    const subir = [];
    for (const [nome, reg] of Object.entries(m)) {
      const task = tarefas.find((x) => x.file === reg.file);
      if (!task || !(task.dificuldade > (reg.dificuldade || 0))) continue;
      const vivo = agents().find((a) => a.tab_name === nome);
      if (!vivo) continue;
      const { model, effort } = nivel(task.dificuldade);
      if (reg.agente === "claude") {
        await hc(["send", vivo.address, `/model ${model}`]).catch(() => {});
        await hc(["send", vivo.address, `/effort ${effort}`]).catch(() => {});
        notify({ title: `Missão subiu para ${"★".repeat(task.dificuldade)}`, body: `${task.titulo}: Claude agora em ${model}, esforço ${effort}.`, level: "success" });
      } else {
        notify({ title: `Missão subiu para ${"★".repeat(task.dificuldade)}`, body: `${task.titulo}: reabra o Codex pelo ⚔ Herói para usar esforço ${effort}.`, level: "info" });
      }
      subir.push([nome, task.dificuldade]);
    }
    if (subir.length) await this.gravarMissoes((mm) => { for (const [nome, d] of subir) if (mm[nome]) mm[nome].dificuldade = d; });
  }

  addBoard(cx) {
    const title = this.boardInput.value().trim();
    if (!title) return;
    cx.spawn(async (cx) => {
      try {
        await this.board_(["add", title, this.boardType, this.boardProject, String(this.boardLevel), this.boardForm, this.paraInput.value().trim()]);
        this.paraInput.set_value("");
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

  setLevel(file, n, cx) {
    cx.spawn(async (cx) => {
      try { await this.board_(["set", file, "dificuldade", String(n)]); await this.loadBoard(); }
      catch (e) { notify({ title: "Não consegui mudar a dificuldade", body: String(e.message ?? e), level: "error" }); }
      cx.notify();
    });
  }

  startRename(task, cx) {
    if (this.renaming === task.file) { this.renaming = null; cx.notify(); return; }
    this.renaming = task.file;
    this.renameInput.set_value(task.titulo);
    cx.notify();
  }

  saveRename(cx) {
    const file = this.renaming, nome = this.renameInput.value().trim();
    if (!file || !nome) return;
    cx.spawn(async (cx) => {
      try { await this.board_(["set", file, "titulo", nome]); this.renaming = null; await this.loadBoard(); }
      catch (e) { notify({ title: "Não consegui renomear", body: String(e.message ?? e), level: "error" }); }
      cx.notify();
    });
  }

  // Abre uma aba na sede da guilda com a IA já recebendo a missão (ela segue o AGENTS.md).
  delegate(task, agent) {
    this.delegating = null;
    const thread = task.forma === "dungeon" ? ` Esta é uma dungeon com várias threads: abra uma NOVA thread, acrescentando em "## Threads" uma linha "- AAAA-MM-DD (${agent}): foco da thread", e trabalhe só nesse foco.`
      : task.forma === "suporte" ? ` Esta é uma missão de suporte${task.para ? ` para ${task.para}` : ""}: o objetivo é apoiar outra pessoa; explique o que for feito de forma que ela consiga seguir sozinha depois.` : "";
    const prompt = `Pegue a tarefa tarefas/${task.status}/${task.file} seguindo o AGENTS.md desta pasta: mova para em-andamento, registre o andamento e preencha o Resultado ao concluir.${thread}`;
    this.abrirMissao(task, agent, tabName(task), heroArgv(agent, task, prompt));
  }

  // Reabrir: se já existe uma IA aberta com esta missão, só volta o cartão para a campanha e
  // vai até ela; se não existe (acabou o token, ou quer outra IA), pergunta qual usar.
  reopen(task, cx) {
    const live = agents().find((a) => a.tab_name === tabName(task));
    if (live) {
      this.moveBoard(task.file, "em-andamento", cx);
      run("agent.focus", { terminal: live.address });
      return;
    }
    const d = this.delegating;
    this.delegating = d && d.file === task.file && d.mode === "reabrir" ? null : { file: task.file, mode: "reabrir" };
    cx.notify();
  }

  reopenWith(task, agent, cx) {
    this.delegating = null;
    cx.spawn(async (cx) => {
      try {
        await this.board_(["move", task.file, "em-andamento"]);
        await this.loadBoard();
        const prompt = `A missão tarefas/em-andamento/${task.file} foi reaberta porque ainda precisa de ajustes. Leia o AGENTS.md e o arquivo da missão (Contexto, Andamento e Resultado), pergunte o que precisa mudar, registre o andamento (data e agente) e atualize o Resultado ao concluir.`;
        this.abrirMissao(task, agent, tabName(task), heroArgv(agent, task, prompt));
      } catch (e) { notify({ title: "Não consegui reabrir a missão", body: String(e.message ?? e), level: "error" }); }
      cx.notify();
    });
  }

  // Preparação: abre a IA na sede para reunir contexto da missão ainda aberta (sem começar a campanha).
  map(task, agent) {
    this.delegating = null;
    const prompt = `Vamos mapear a missão tarefas/${task.status}/${task.file} ANTES de começar. Leia o AGENTS.md, regras/, contexto/decisoes.md e os resumos recentes em sessoes/, depois o arquivo da missão. Faça perguntas para entender o cenário e junte contexto comigo. Não execute a missão, não mova o arquivo e não preencha o agente: ela continua em pendentes. Ao final, registre o que ficou combinado numa seção "## Contexto" do arquivo (ajustando Objetivo e Critérios de pronto se preciso) e uma linha em Andamento.`;
    this.abrirMissao(task, agent, ("Mapa: " + task.titulo).slice(0, 24), heroArgv(agent, task, prompt));
  }

  // Abre o arquivo da missão (ou a pasta) no programa padrão do sistema.
  openPath(path) {
    if (typeof path !== "string" || !path.startsWith(GUILDA)) return;
    const win = typeof process !== "undefined" ? process.platform === "win32" : true;
    exec(win ? "explorer" : "xdg-open", [path]).catch(() => {});
  }

  toggle(key, cx) {
    this.open.has(key) ? this.open.delete(key) : this.open.add(key);
    try { localStorage.setItem("recolhidos", JSON.stringify([...this.open])); } catch {}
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
    const b = this.board;
    if (this.boardError) return [div().px(14).py(4).text_size(14).text_color(t.ansi1).child(this.boardError)];
    // Cada grupo tem um rótulo em cima; os botões são maiores e a opção escolhida fica preenchida.
    const btn = (id, text, on, color, onClick) => div().id(id).flex_none().px(10).h(30).flex().items_center().rounded(4).border(1).text_size(14)
      .border_color(on ? color : t.border).text_color(on ? "#10101a" : t.foreground).bg(on ? color : `${t.background}99`)
      .cursor_pointer().hover((s) => s.border_color(color))
      .on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); }).child(text);
    const group = (label, kids) => v_flex().gap(3)
      .child(div().text_size(12).text_color(t.dim).child(label.toUpperCase()))
      .child(h_flex().gap(6).items_center().flex_wrap().children(kids));
    // Criar missão: a pessoa pede a uma IA, que cria e define a dificuldade (regras no AGENTS.md).
    const input = div().flex_none().px(12).pt(4).pb(2).text_size(13).text_color(t.dim)
      .child("Peça a missão a uma IA: ela forja o pergaminho e define a dificuldade.");
    const _form = () => v_flex().id("board-new").flex_none().px(10).py(4).gap(8)
      .child(Input.new(this.boardInput).h(34).px(8).border(1).border_color(t.accent).bg(`${t.background}cc`).text_size(15).text_color(t.foreground))
      .child(group("Tipo", KINDS.map((k) => btn(`bt-${k.id}`, `${k.icon} ${k.label}`, this.boardType === k.id, t.accent, (cx) => { this.boardType = k.id; cx.notify(); }))))
      .child(group("Forma", FORMS.map((f) => btn(`bf-${f.id}`, `${f.icon} ${f.label}`, this.boardForm === f.id, f.bright, (cx) => { this.boardForm = f.id; cx.notify(); }))))
      .when(this.boardForm === "suporte", (el) => el.child(Input.new(this.paraInput).h(32).px(8).border(1).border_color(FORM.suporte.bright).bg(`${t.background}cc`).text_size(14).text_color(t.foreground)))
      .when((b?.projetos ?? []).length > 0, (el) => el.child(group("Projeto", ["", ...b.projetos].map((p) =>
        btn(`bp-${p || "guilda"}`, p || "Guilda", this.boardProject === p, t.accent, (cx) => { this.boardProject = p; cx.notify(); })))))
      .child(group("Dificuldade", [1, 2, 3, 4, 5].map((n) => div().id(`lv-${n}`).flex_none().text_size(24).cursor_pointer()
        .text_color(n <= this.boardLevel ? GOLD : t.dim).tooltip(`Nível ${n}`)
        .on_click((_e, cx) => { this.boardLevel = n; cx.notify(); }).child(n <= this.boardLevel ? "★" : "☆"))))
      .child(h_flex().items_center().child(div().flex_1())
        .child(btn("board-add", "⚒ Forjar", true, GOLD, (cx) => this.addBoard(cx))));
    const columns = COLUMNS.flatMap((col) => {
      const all = b?.[col.id] ?? [];
      const shown = col.id === "concluidas" && !this.allDone ? all.slice(0, DONE_SHOWN) : all;
      const color = col.id === "em-andamento" ? t.ansi4 : col.id === "concluidas" ? t.ansi2 : t.ansi3;
      const fechado = this.open.has(col.id);
      const title = h_flex().id(`col-${col.id}`).flex_none().px(10).pt(10).pb(2).gap(8).items_center().cursor_pointer()
        .tooltip(fechado ? "Mostrar as missões" : "Ocultar as missões")
        .hover((el) => el.text_color(t.foreground)).on_click((_e, cx) => this.toggle(col.id, cx))
        .child(div().flex_none().w(12).text_size(12).text_color(t.dim).child(fechado ? "▸" : "▾"))
        .child(div().size(9).flex_none().bg(color))
        .child(div().flex_1().text_size(14).text_color(t.dim).child(`${col.label} (${all.length})`));
      if (fechado) return [title];
      const rows = shown.flatMap((task) => this.taskRows(task, color, t));
      if (col.id === "concluidas" && all.length > DONE_SHOWN) {
        rows.push(div().id("done-more").flex_none().pl(26).py(3).text_size(14).text_color(t.dim).cursor_pointer()
          .hover((el) => el.text_color(t.foreground)).on_click((_e, cx) => { this.allDone = !this.allDone; cx.notify(); })
          .child(this.allDone ? "mostrar menos" : `ver todas (${all.length})`));
      }
      if (!all.length) rows.push(div().flex_none().pl(26).py(2).text_size(14).text_color(t.dim).child("—"));
      return [title, ...rows];
    });
    return [input, ...columns];
  }

  // Cada missão é um pergaminho: título, ações, e uma linha com tipo, dificuldade (estrelas),
  // projeto/dungeon e a IA que pegou (dourado).
  taskRows(task, color, t) {
    const kind = KIND[task.tipo];
    const done = task.status === "concluidas";
    const paper = done ? PAPER_DONE : PAPER;
    // Botões do rodapé: com rótulo, para ficar claro o que cada um faz.
    const act = (id, text, tip, fn) => div().id(`${id}-${task.file}`).flex_none().px(7).h(24).flex().items_center().rounded(4).border(1).border_color(EDGE)
      .bg(`${EDGE}1f`).text_size(13).text_color(INK).tooltip(tip).cursor_pointer().hover((el) => el.bg(`${EDGE}55`))
      .on_click((_e, cx) => { cx.stop_propagation(); fn(cx); }).child(text);
    const menu = (mode) => (cx) => { const d = this.delegating; this.delegating = d && d.file === task.file && d.mode === mode ? null : { file: task.file, mode }; cx.notify(); };
    const actions = task.status === "pendentes"
      ? [act("map", "🗺 Mapear", "Mapear com uma IA (reunir contexto antes da campanha)", menu("mapa")),
         act("delegate", task.forma === "dungeon" ? "⚔ Nova thread" : "⚔ Herói", task.forma === "dungeon" ? "Enviar um herói (abre uma nova thread)" : "Enviar um herói (IA)", menu("campanha")),
         act("start", "▶ Partir", "Partir em campanha", (cx) => this.moveBoard(task.file, "em-andamento", cx))]
      : task.status === "em-andamento"
        ? [act("delegate", task.forma === "dungeon" ? "⚔ Nova thread" : "⚔ Herói", task.forma === "dungeon" ? "Enviar um herói (abre uma nova thread)" : "Enviar um herói (IA)", menu("campanha")),
           act("back", "↩ Voltar", "Voltar ao quadro", (cx) => this.moveBoard(task.file, "pendentes", cx)),
           act("done", "✓ Cumprir", "Missão cumprida", (cx) => this.moveBoard(task.file, "concluidas", cx))]
        : [];
    // Concluída: só o símbolo de reabrir, no canto do cartão.
    const reopen = div().id(`reopen-${task.file}`).flex_none().px(6).text_size(22).text_color(INK_DIM).cursor_pointer()
      .tooltip("Reabrir a missão (se não houver IA com ela aberta, pergunta qual usar)").hover((el) => el.text_color(INK))
      .on_click((_e, cx) => { cx.stop_propagation(); this.reopen(task, cx); }).child("↺");
    // Clicar no nome edita (renomeia) a missão.
    const title = this.renaming === task.file
      ? h_flex().gap(6).items_center()
          .child(div().flex_1().child(Input.new(this.renameInput).h(32).px(8).border(1).border_color(EDGE).bg("#fffaf0").text_size(16).text_color(INK)))
          .child(act("rs", "Salvar", "Salvar o novo nome (Enter)", (cx) => this.saveRename(cx)))
      : h_flex().gap(6).items_start()
          .child(div().id(`name-${task.file}`).flex_1().min_w(0).text_size(15).text_color(done ? INK_DIM : INK).cursor_pointer()
            .tooltip("Clique para renomear").hover((el) => el.text_color("#000000"))
            .on_click((_e, cx) => { cx.stop_propagation(); this.startRename(task, cx); }).child(task.titulo))
          .when(done, (el) => el.child(reopen));

    const projeto = (task.projeto ?? "").split(/[\\/]/).filter(Boolean).pop();
    const stars = h_flex().flex_none().items_center().children([1, 2, 3, 4, 5].map((n) =>
      div().id(`star-${n}-${task.file}`).flex_none().text_size(17).text_color(n <= task.dificuldade ? STAR : INK_DIM)
        .tooltip(`Dificuldade ${task.dificuldade || "—"} de 5: definida pela IA; sobe só quando você pedir algo mais aprofundado`)
        .child(n <= task.dificuldade ? "★" : "☆")));
    const form = FORM[task.forma] ?? FORM.missao;
    const detail = task.forma === "dungeon" ? `${task.threads} thread${task.threads === 1 ? "" : "s"}`
      : task.forma === "suporte" ? (task.para ? `para ${task.para}` : "apoio") : "";
    const info = h_flex().flex_none().gap(6).items_center().flex_wrap()
      .child(div().flex_none().px(6).py(1).rounded(3).text_size(13).bg(form.c).text_color("#fff8e6").child(`${form.icon} ${form.label}${detail ? ` · ${detail}` : ""}`))
      .child(div().flex_none().px(5).py(1).rounded(3).border(1).border_color(INK).text_size(12).text_color(INK).child(`${kind ? kind.icon : "📜"} ${(kind ? kind.label : "Missão").toUpperCase()}`))
      .child(stars)
      .when(Boolean(projeto), (el) => el.child(div().flex_none().text_size(13).text_color(INK_DIM).child(projeto)));
    // Sem nome de IA nem data no cartão: qualquer IA pode atuar depois; a ordem da lista
    // já vem pela última atualização (board.mjs).
    const card = h_flex().id(`task-${task.file}`).flex_none().bg(paper).border(1).border_color(EDGE).cursor_pointer()
      .tooltip("Abrir o pergaminho da missão").on_click(() => this.openPath(task.path))
      .child(div().w(6).flex_none().bg(form.c))
      .child(v_flex().flex_1().min_w(0).px(8).py(5).gap(3)
        .child(title)
        .child(info)
        .when(actions.length > 0, (el) => el.child(h_flex().gap(6).items_center().flex_wrap().pt(4).border_t(1).border_color(`${EDGE}66`).children(actions))));
    const rows = [div().flex_none().px(10).pb(5).child(card)];
    if (this.delegating?.file !== task.file) return rows;
    const mode = this.delegating.mode;
    const go = mode === "mapa" ? (a) => this.map(task, a) : mode === "reabrir" ? (a, cx) => this.reopenWith(task, a, cx) : (a) => this.delegate(task, a);
    return [...rows, h_flex().id(`deleg-${task.file}`).flex_none().pl(20).pr(8).pb(6).gap(6).items_center().flex_wrap()
      .child(div().text_size(14).text_color(t.dim).child(mode === "mapa" ? "Mapear com:" : mode === "reabrir" ? "Reabrir com qual IA?" : task.forma === "dungeon" ? "Nova thread com:" : "Herói:"))
      .child(this.chip(`dc-${task.file}`, "Claude", false, t, (cx) => go("claude", cx)))
      .child(this.chip(`dx-${task.file}`, "Codex", false, t, (cx) => go("codex", cx)))
      .when(mode === "reabrir", (el) => el.child(this.chip(`dn-${task.file}`, "Só reabrir", false, t, (cx) => { this.delegating = null; this.moveBoard(task.file, "em-andamento", cx); })))];
  }

  render(cx) {
    const t = theme();
    const body = this.loading ? [div().px(12).py(6).text_size(14).text_color(t.dim).child("Abrindo o salão…")] : this.boardRows(t);
    return v_flex().size_full().min_h(0).relative().font_family(FONT).text_size(13).text_color(t.foreground).bg(t.chrome)
      .child(salao())
      .child(h_flex().h(42).flex_none().px(12).gap(8).items_center().border_b(1).border_color(t.border)
        .child(div().flex_1().text_size(18).text_color(t.accent).child("⚔ Salão da Guilda"))
        .child(div().id("board-all").flex_none().px(5).rounded(3).text_size(15).text_color(t.dim)
          .tooltip(COLUMNS.every((c) => this.open.has(c.id)) ? "Mostrar todas as missões" : "Ocultar todas as missões")
          .hover((el) => el.bg(t.hover).text_color(t.foreground))
          .on_click((_e, cx) => {
            cx.stop_propagation();
            const tudo = COLUMNS.every((c) => this.open.has(c.id));
            this.open = new Set(tudo ? [] : COLUMNS.map((c) => c.id));
            try { localStorage.setItem("recolhidos", JSON.stringify([...this.open])); } catch {}
            cx.notify();
          })
          .child(COLUMNS.every((c) => this.open.has(c.id)) ? "⊞" : "⊟"))
        .child(div().id("board-folder").flex_none().px(5).rounded(3).text_size(16).text_color(t.dim).tooltip(`Abrir a pasta da guilda (${GUILDA})`)
          .hover((el) => el.bg(t.hover).text_color(t.foreground))
          .on_click((_e, cx) => { cx.stop_propagation(); this.openPath(GUILDA); }).child("📂")))
      .child(v_flex().flex_1().min_h(0).py(4).gap(1).overflow_y_scrollbar().mode("always").children(body));
  }
}
