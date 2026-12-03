// Administração: os projetos e as sessões do Claude Code (lidos de ~/.claude/projects
// por scan.mjs). Clicar numa sessão aberta leva ao terminal dela; numa fechada, retoma
// com `claude --resume`. Sessões podem ser marcadas como Task, Estudo de viabilidade ou
// Análise para futura demanda; só a marcação é guardada aqui (o histórico é do Claude).

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { agents, appHome, exec, hc, readTextFile, run, theme, checking, pickFolder, notify } from "herdr";

const FONT = "Pixelated MS Sans Serif";
const HOME = appHome();
const SCAN = `${HOME}/mods/guild-menu/scan.mjs`;
const SESSIONS_DIR = `${HOME}/data/traveler/sessions`;
// Projetos do Claude Code na nuvem (claude.ai/code): nome e link, editáveis neste arquivo.
const CLOUD = `${HOME}/mods/guild-menu/cloud.json`;
// Pasta de onde as sessões na nuvem são criadas (o Claude já confia nela; nada dela é enviado,
// porque não é um repositório git).
const CLOUD_CWD = "__CLOUD_CWD__";
// Sede da guilda: tarefas, regras e contexto compartilhado (ver AGENTS.md lá dentro).
const GUILDA = "__GUILDA_DIR__";
const BOARD = `${HOME}/mods/guild-menu/board.mjs`;
const COLUMNS = [
  { id: "pendentes", label: "PENDENTES" },
  { id: "em-andamento", label: "EM ANDAMENTO" },
  { id: "concluidas", label: "CONCLUÍDAS" },
];
const DONE_SHOWN = 5;
const KINDS = [
  { id: "task", label: "Task", short: "Task" },
  { id: "estudo", label: "Estudo de viabilidade", short: "Estudo" },
  { id: "analise", label: "Análise p/ futura demanda", short: "Análise" },
];
const KIND = Object.fromEntries(KINDS.map((k) => [k.id, k]));
const PAGE = 8;

function when(ms) {
  const d = new Date(ms), now = new Date();
  const p = (n) => String(n).padStart(2, "0");
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay ? `hoje ${p(d.getHours())}:${p(d.getMinutes())}` : `${p(d.getDate())}/${p(d.getMonth() + 1)}`;
}

export default class Admin extends View {
  init(_props, cx) {
    this.projects = [];
    this.cloud = [];
    this.loading = true;
    this.error = null;
    this.live = {}; // sessionId -> terminal
    this.tags = this.read("tags", {});
    this.open = new Set(this.read("open", []));
    this.more = new Set();
    this.filter = "all";
    this.tagging = null;
    // Nuvem: sessões criadas por aqui; "Ver todas" abre o seletor do Claude com todas.
    // As criadas pela versão anterior apontavam para o link do projeto: ficam fora.
    this.cloudSessions = this.read("cloudSessions", []).filter((s) => s && s.project === null);
    this.cloudBusy = null; // texto de andamento
    this.taskInput = InputState.new({ placeholder: "Nova tarefa… (Enter envia)" });
    this.taskInput.on("submit", (_e, cx) => this.createCloudTask(cx));
    // Quadro da guilda (<pasta da guilda>/tarefas).
    this.board = null;
    this.boardError = null;
    this.boardType = "task";
    this.delegating = null; // arquivo com o menu "enviar para" aberto
    this.allDone = false;
    this.boardInput = InputState.new({ placeholder: "Nova tarefa da guilda… (Enter cria)" });
    this.boardInput.on("submit", (_e, cx) => this.addBoard(cx));
    if (checking()) { this.loading = false; return; }
    this.resolveClaude(null);
    this.scan(cx);
    cx.timer.every(20000, (cx) => this.scan(cx));
  }

  read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback; } catch { return fallback; }
  }

  scan(cx) {
    cx.spawn(async (cx) => {
      try {
        const r = await exec("node", [SCAN], { timeout: 20000 });
        if (r.code === 0) { this.projects = JSON.parse(r.stdout); this.error = null; }
        else this.error = "Não consegui ler os projetos do Claude.";
      } catch { this.error = "Não consegui ler os projetos do Claude (Node.js no PATH?)."; }
      // Qual sessão está aberta em qual terminal: o coletor de status grava o sessionId.
      const live = {};
      for (const a of agents()) {
        if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(a.address)) continue;
        const text = await readTextFile(`${SESSIONS_DIR}/${a.address}.json`).catch(() => null);
        try { const id = JSON.parse(text)?.sessionId; if (id) live[id] = a.address; } catch {}
      }
      this.live = live;
      await this.loadBoard();
      const cloud = await readTextFile(CLOUD).catch(() => null);
      try {
        const list = JSON.parse(cloud);
        this.cloud = Array.isArray(list) ? list.filter((c) => c && typeof c.name === "string" && /^https:\/\/claude\.ai\//.test(c.url ?? "")) : [];
      } catch { this.cloud = []; }
      this.loading = false;
      cx.notify();
    });
  }

  toggleOpen(folder, cx) {
    this.open.has(folder) ? this.open.delete(folder) : this.open.add(folder);
    localStorage.setItem("open", JSON.stringify([...this.open]));
    cx.notify();
  }

  tag(id, kind, cx) {
    if (kind) this.tags[id] = kind; else delete this.tags[id];
    localStorage.setItem("tags", JSON.stringify(this.tags));
    this.tagging = null;
    cx.notify();
  }

  openSession(project, s) {
    const terminal = this.live[s.id];
    if (terminal && agents().some((a) => a.address === terminal)) { run("agent.focus", { terminal }); return; }
    run("tab.new", { folder: project.folder, argv: ["claude", "--resume", s.id], name: [...s.title].slice(0, 24).join("") });
  }

  newSession(folder, name) {
    run("tab.new", { folder, argv: ["claude"], name });
  }

  // Escolhe (ou cria, pelo próprio seletor do Windows) uma pasta e abre um Claude nela.
  newProject(cx) {
    cx.spawn(async () => {
      const folder = await pickFolder({ prompt: "Pasta do novo projeto (pode criar uma nova aqui)" }).catch(() => null);
      if (folder) this.newSession(folder, folder.split(/[\\/]/).filter(Boolean).pop());
    });
  }

  // ---- quadro da guilda ----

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
        await this.board_(["add", title, this.boardType]);
        this.boardInput.set_value("");
        await this.loadBoard();
      } catch (e) { notify({ title: "Não consegui criar a tarefa", body: String(e.message ?? e), level: "error" }); }
      cx.notify();
    });
  }

  moveBoard(file, to, cx) {
    cx.spawn(async (cx) => {
      try { await this.board_(["move", file, to]); await this.loadBoard(); }
      catch (e) { notify({ title: "Não consegui mover a tarefa", body: String(e.message ?? e), level: "error" }); }
      cx.notify();
    });
  }

  // Abre uma aba na sede da guilda com a IA já recebendo a tarefa (ela segue o AGENTS.md).
  delegate(task, agent) {
    this.delegating = null;
    const prompt = `Pegue a tarefa tarefas/${task.status}/${task.file} seguindo o AGENTS.md desta pasta: mova para em-andamento, registre o andamento e preencha o Resultado ao concluir.`;
    run("tab.new", { folder: GUILDA, argv: [agent, prompt], name: [...task.titulo].slice(0, 24).join("") });
  }

  // Abre o arquivo da tarefa (ou a pasta) no programa padrão do Windows.
  openPath(path) {
    if (typeof path !== "string" || !path.startsWith(GUILDA)) return;
    exec("explorer", [path]).catch(() => {});
  }

  boardRows(t) {
    if (this.filter !== "all") return [];
    const key = "__board";
    const opened = !this.open.has(key);
    const b = this.board;
    const head = h_flex().id("board-head").flex_none().h(28).px(8).gap(6).items_center().cursor_pointer()
      .hover((el) => el.bg(t.hover)).on_click((_e, cx) => this.toggleOpen(key, cx))
      .child(svg(`mods/workspace-chrome/chevron-${opened ? "down" : "right"}.svg`).size(11).flex_none())
      .child(div().flex_1().text_size(11).text_color(t.dim).child(`QUADRO DA GUILDA · ${GUILDA}`))
      .child(div().id("board-folder").flex_none().px(4).rounded(3).text_size(11).text_color(t.dim).tooltip("Abrir a pasta da guilda")
        .hover((el) => el.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => { cx.stop_propagation(); this.openPath(GUILDA); }).child("📂"));
    if (!opened) return [head];
    if (this.boardError) return [head, div().px(14).py(4).text_size(11.5).text_color(t.ansi1).child(this.boardError)];
    const input = v_flex().id("board-new").flex_none().pl(14).pr(8).py(4).gap(4)
      .child(Input.new(this.boardInput).h(30).px(8).border(1).border_color(t.accent).bg(t.background).text_size(12.5).text_color(t.foreground))
      .child(h_flex().gap(4).items_center()
        .children(KINDS.map((k) => this.chip(`bt-${k.id}`, k.short, this.boardType === k.id, t, (cx) => { this.boardType = k.id; cx.notify(); })))
        .child(div().flex_1())
        .child(this.chip("board-add", "Criar", false, t, (cx) => this.addBoard(cx))));
    const columns = COLUMNS.flatMap((col) => {
      const all = b?.[col.id] ?? [];
      const shown = col.id === "concluidas" && !this.allDone ? all.slice(0, DONE_SHOWN) : all;
      const color = col.id === "em-andamento" ? t.ansi4 : col.id === "concluidas" ? t.ansi2 : t.ansi3;
      const title = h_flex().flex_none().pl(14).pr(8).pt(6).gap(6).items_center()
        .child(div().size(7).flex_none().bg(color))
        .child(div().flex_1().text_size(11).text_color(t.dim).child(`${col.label} (${all.length})`));
      const rows = shown.flatMap((task) => this.taskRows(task, color, t));
      if (col.id === "concluidas" && all.length > DONE_SHOWN) {
        rows.push(div().id("done-more").flex_none().pl(28).py(2).text_size(11).text_color(t.dim).cursor_pointer()
          .hover((el) => el.text_color(t.foreground)).on_click((_e, cx) => { this.allDone = !this.allDone; cx.notify(); })
          .child(this.allDone ? "mostrar menos" : `ver todas (${all.length})`));
      }
      if (!all.length) rows.push(div().flex_none().pl(28).py(2).text_size(11).text_color(t.dim).child("—"));
      return [title, ...rows];
    });
    return [head, input, ...columns];
  }

  taskRows(task, color, t) {
    const kind = KIND[task.tipo];
    const act = (id, text, tip, fn) => div().id(`${id}-${task.file}`).flex_none().px(4).rounded(3).text_size(11.5).text_color(t.dim)
      .tooltip(tip).hover((el) => el.bg(t.hover).text_color(t.foreground))
      .on_click((_e, cx) => { cx.stop_propagation(); fn(cx); }).child(text);
    const actions = task.status === "pendentes"
      ? [act("start", "▶", "Começar (mover para em andamento)", (cx) => this.moveBoard(task.file, "em-andamento", cx))]
      : task.status === "em-andamento"
        ? [act("back", "↩", "Voltar para pendentes", (cx) => this.moveBoard(task.file, "pendentes", cx)),
           act("done", "✓", "Concluir", (cx) => this.moveBoard(task.file, "concluidas", cx))]
        : [act("reopen", "↺", "Reabrir", (cx) => this.moveBoard(task.file, "em-andamento", cx))];
    if (task.status !== "concluidas") {
      actions.unshift(act("delegate", "⚔", "Enviar para uma IA", (cx) => { this.delegating = this.delegating === task.file ? null : task.file; cx.notify(); }));
    }
    const row = h_flex().id(`task-${task.file}`).flex_none().pl(22).pr(6).py(3).gap(6).items_center().cursor_pointer()
      .hover((el) => el.bg(t.hover)).tooltip("Abrir o arquivo da tarefa")
      .on_click(() => this.openPath(task.path))
      .child(div().size(5).flex_none().bg(color))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(task.status === "concluidas" ? t.dim : t.foreground).child(task.titulo))
      .when(Boolean(kind) && kind.id !== "task", (el) => el.child(div().flex_none().px(3).border(1).border_color(t.accent).text_size(9.5).text_color(t.accent).child(kind.short)))
      .when(Boolean(task.agente), (el) => el.child(div().flex_none().text_size(10).text_color(t.dim).child(task.agente)))
      .children(actions);
    if (this.delegating !== task.file) return [row];
    return [row, h_flex().id(`deleg-${task.file}`).flex_none().pl(34).pr(6).py(3).gap(4)
      .child(div().text_size(10.5).text_color(t.dim).child("Enviar para:"))
      .child(this.chip(`dc-${task.file}`, "Claude", false, t, () => this.delegate(task, "claude")))
      .child(this.chip(`dx-${task.file}`, "Codex", false, t, () => this.delegate(task, "codex")))];
  }

  // claude.cmd chama bin\claude.exe; usamos o .exe direto para não passar texto livre pelo cmd.
  async resolveClaude() {
    if (this.claudeExe) return this.claudeExe;
    try {
      const r = await exec("powershell", ["-NoProfile", "-Command",
        "$c = (Get-Command claude.cmd -ErrorAction SilentlyContinue).Source; if ($c) { Join-Path (Split-Path $c) 'node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe' }"]);
      const path = r.stdout.trim();
      if (path) this.claudeExe = path;
    } catch {}
    return this.claudeExe ?? "claude";
  }

  saveCloud() {
    localStorage.setItem("cloudSessions", JSON.stringify(this.cloudSessions.slice(0, 200)));
  }

  // Nova tarefa na nuvem: `claude --cloud "tarefa"` precisa de um terminal interativo, então
  // roda num terminal do HERDR em segundo plano, lê o link da sessão e fecha o terminal.
  // (A CLI não cria sessão dentro de um projeto específico do claude.ai.)
  createCloudTask(cx) {
    const task = this.taskInput.value().trim();
    if (!task || this.cloudBusy) return;
    this.cloudBusy = "Criando sessão na nuvem…";
    cx.notify();
    cx.spawn(async (cx) => {
      let address = null, found = null;
      try {
        const exe = await this.resolveClaude();
        const r = await hc(["run", "--bg", "--json", "--cwd", CLOUD_CWD, exe, "--cloud", task]);
        address = JSON.parse(r.stdout).address;
        // Termina quando o link aparece, quando dá erro, quando pede algo ou quando o processo sai.
        await hc(["wait", address, "--output", "claude.ai/code/session_", "--timeout", "90"]);
        const screen = (await hc(["read", address])).stdout ?? "";
        const m = screen.match(/https:\/\/claude\.ai\/code\/(session_[A-Za-z0-9]+)/);
        if (m) found = { sessionId: m[1], url: `https://claude.ai/code/${m[1]}` };
        else if (/NVM Firewall/.test(screen)) this.firewall = true;
      } catch {}
      if (address) { try { await hc(["kill", address]); } catch {} try { await hc(["rm", address]); } catch {} }
      if (found) {
        this.cloudSessions = [{ project: null, title: [...task].slice(0, 120).join(""), ...found, created: Date.now() }, ...this.cloudSessions];
        this.saveCloud();
        this.taskInput.set_value("");
        notify({ title: "Sessão criada na nuvem", body: task.slice(0, 60), level: "success" });
      } else {
        notify({ title: "Não consegui criar a sessão", level: "error",
          body: this.firewall ? "O NVM Firewall está perguntando sobre o claude: abra \"Ver todas\" e responda y." : "Veja se o Claude está logado e tente de novo." });
      }
      this.cloudBusy = null;
      cx.notify();
    });
  }

  // Abre a sessão numa aba do HERDR com o histórico completo (claude --teleport).
  teleport(s) {
    run("tab.new", { folder: CLOUD_CWD, argv: ["claude", "--teleport", s.sessionId], name: [...s.title].slice(0, 24).join("") });
  }

  // Lista de todas as sessões da nuvem (seletor do próprio Claude), numa aba nova.
  teleportPicker() {
    run("tab.new", { folder: CLOUD_CWD, argv: ["claude", "--teleport"], name: "Nuvem" });
  }

  forgetCloud(sessionId, cx) {
    this.cloudSessions = this.cloudSessions.filter((s) => s.sessionId !== sessionId);
    this.saveCloud();
    cx.notify();
  }

  // Abre o link no navegador padrão (ou no app do Claude, se ele estiver registrado para claude.ai).
  openUrl(url) {
    if (!/^https:\/\/claude\.ai\/[A-Za-z0-9_\/-]+$/.test(url)) return;
    exec("rundll32", ["url.dll,FileProtocolHandler", url]).catch(() => {});
  }

  cloudRows(t) {
    if (this.filter !== "all") return [];
    const key = "__cloud";
    const opened = !this.open.has(key); // aberto por padrão
    const head = h_flex().id("cloud-head").flex_none().h(28).px(8).gap(6).items_center().cursor_pointer()
      .hover((el) => el.bg(t.hover)).on_click((_e, cx) => this.toggleOpen(key, cx))
      .child(svg(`mods/workspace-chrome/chevron-${opened ? "down" : "right"}.svg`).size(11).flex_none())
      .child(div().flex_1().text_size(11).text_color(t.dim).child("NA NUVEM · claude.ai/code"));
    if (!opened) return [head];
    const projects = this.cloud.map((c, i) => h_flex().id(`cloud-${i}`).flex_none().h(28).pl(22).pr(8).gap(6).items_center().cursor_pointer()
      .hover((el) => el.bg(t.hover)).tooltip("Abrir aqui as sessões da nuvem (com histórico)")
      .on_click(() => this.teleportPicker())
      .child(svg("mods/workspace-chrome/server.svg").size(13).flex_none().text_color(t.accent))
      .child(div().flex_1().min_w(0).truncate().text_size(13.5).text_color(t.foreground).child(c.name))
      .child(div().id(`cloud-web-${i}`).flex_none().px(4).rounded(3).text_size(10.5).text_color(t.dim).tooltip("Abrir no app/navegador do Claude")
        .hover((el) => el.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => { cx.stop_propagation(); this.openUrl(c.url); }).child("↗")));
    const sessionsHead = h_flex().flex_none().pl(14).pr(8).pt(6).gap(6).items_center()
      .child(div().flex_1().text_size(11).text_color(t.dim).child("SESSÕES"))
      .child(this.chip("cloud-all", "Ver todas", false, t, () => this.teleportPicker()));
    const box = v_flex().id("cloud-box").flex_none().pl(22).pr(8).py(4).gap(4)
      .child(Input.new(this.taskInput).h(30).px(8).border(1).border_color(t.accent).bg(t.background).text_size(12.5).text_color(t.foreground))
      .child(h_flex().gap(6).items_center()
        .child(div().flex_1().text_size(10.5).text_color(this.cloudBusy ? t.ansi4 : t.dim)
          .child(this.cloudBusy ?? "Nova tarefa: cria uma sessão na nuvem."))
        .child(this.chip("cloud-send", "Enviar", false, t, (cx) => this.createCloudTask(cx))));
    const list = this.cloudSessions.map((s) => h_flex().id(`cs-${s.sessionId}`).flex_none().pl(22).pr(6).py(3).gap(6).items_center().cursor_pointer()
      .hover((el) => el.bg(t.hover)).tooltip("Abrir aqui, com o histórico (teleport)")
      .on_click(() => this.teleport(s))
      .child(div().size(6).rounded_full().flex_none().bg(t.accent))
      .child(div().flex_1().min_w(0).truncate().text_size(12).child(s.title))
      .child(div().flex_none().text_size(10.5).text_color(t.dim).child(when(s.updated ?? s.created)))
      .child(div().id(`cs-web-${s.sessionId}`).flex_none().px(3).rounded(3).text_size(11).text_color(t.dim).tooltip("Abrir no navegador")
        .hover((el) => el.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => { cx.stop_propagation(); this.openUrl(s.url); }).child("↗"))
      .child(div().id(`cs-x-${s.sessionId}`).flex_none().px(3).rounded(3).text_size(11).text_color(t.dim).tooltip("Tirar da lista (não apaga na nuvem)")
        .hover((el) => el.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => { cx.stop_propagation(); this.forgetCloud(s.sessionId, cx); }).child("×")));
    const local = div().flex_none().px(8).pt(8).pb(2).text_size(11).text_color(t.dim).child("NESTA MÁQUINA · Claude Code");
    return [head, ...projects, sessionsHead, box, ...list, local];
  }

  // ---- desenho ----

  chip(id, text, on, t, onClick) {
    return div().id(id).flex_none().px(6).h(20).flex().items_center().border(1)
      .border_color(on ? t.accent : t.border).text_color(on ? t.accent : t.dim).text_size(11)
      .cursor_pointer().hover((s) => s.border_color(t.accent).text_color(t.foreground))
      .on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); }).child(text);
  }

  sessionRows(project, s, t) {
    const kind = this.tags[s.id] ? KIND[this.tags[s.id]] : null;
    const live = Boolean(this.live[s.id]);
    const rows = [h_flex().id(`s-${s.id}`).flex_none().pl(28).pr(6).py(3).gap(6).items_center().cursor_pointer()
      .hover((el) => el.bg(t.hover)).tooltip(live ? "Aberta — clique para ir até ela" : "Clique para retomar esta sessão")
      .on_click(() => this.openSession(project, s))
      .child(div().size(6).rounded_full().flex_none().bg(live ? t.ansi4 : t.border))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(live ? t.foreground : t.muted ?? t.foreground).child(s.title))
      .when(Boolean(kind), (el) => el.child(div().flex_none().px(4).border(1).border_color(t.accent).text_size(10).text_color(t.accent).child(kind.short)))
      .child(div().flex_none().text_size(10.5).text_color(t.dim).child(when(s.updated)))
      .child(div().id(`tag-${s.id}`).flex_none().px(3).text_size(12).text_color(t.dim).rounded(3)
        .hover((el) => el.bg(t.hover).text_color(t.foreground)).tooltip("Marcar como Task / Estudo / Análise")
        .on_click((_e, cx) => { cx.stop_propagation(); this.tagging = this.tagging === s.id ? null : s.id; cx.notify(); })
        .child("☆"))];
    if (this.tagging === s.id) {
      rows.push(h_flex().id(`tags-${s.id}`).flex_none().pl(40).pr(6).py(3).gap(4)
        .children([
          ...KINDS.map((k) => this.chip(`k-${s.id}-${k.id}`, k.short, this.tags[s.id] === k.id, t, (cx) => this.tag(s.id, k.id, cx))),
          ...(kind ? [this.chip(`k-${s.id}-none`, "desmarcar", false, t, (cx) => this.tag(s.id, null, cx))] : []),
        ]));
    }
    return rows;
  }

  projectRows(p, t) {
    const sessions = this.filter === "all" ? p.sessions : p.sessions.filter((s) => this.tags[s.id] === this.filter);
    if (this.filter !== "all" && !sessions.length) return [];
    const opened = this.open.has(p.folder) || this.filter !== "all";
    const liveCount = p.sessions.filter((s) => this.live[s.id]).length;
    const head = h_flex().id(`p-${p.folder}`).flex_none().h(30).px(8).gap(6).items_center().cursor_pointer()
      .hover((el) => el.bg(t.hover)).tooltip(p.folder)
      .on_click((_e, cx) => this.toggleOpen(p.folder, cx))
      .child(svg(`mods/workspace-chrome/chevron-${opened ? "down" : "right"}.svg`).size(11).flex_none())
      .child(svg("mods/workspace-chrome/folder.svg").size(14).flex_none().text_color(t.accent))
      .child(div().flex_1().min_w(0).truncate().text_size(13.5).text_color(t.foreground).child(p.name))
      .when(liveCount > 0, (el) => el.child(div().flex_none().text_size(10.5).text_color(t.ansi4).child(`${liveCount} aberta(s)`)))
      .child(div().flex_none().text_size(10.5).text_color(t.dim).child(`${sessions.length}`))
      .child(div().id(`new-${p.folder}`).flex_none().px(4).rounded(3).text_color(t.dim).tooltip("Nova sessão do Claude neste projeto")
        .hover((el) => el.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => { cx.stop_propagation(); this.newSession(p.folder, p.name); }).child("+"));
    if (!opened) return [head];
    const all = this.more.has(p.folder);
    const shown = all ? sessions : sessions.slice(0, PAGE);
    const rows = shown.flatMap((s) => this.sessionRows(p, s, t));
    if (sessions.length > PAGE) {
      rows.push(div().id(`more-${p.folder}`).flex_none().pl(28).py(3).text_size(11).text_color(t.dim).cursor_pointer()
        .hover((el) => el.text_color(t.foreground))
        .on_click((_e, cx) => { all ? this.more.delete(p.folder) : this.more.add(p.folder); cx.notify(); })
        .child(all ? "mostrar menos" : `ver mais ${sessions.length - PAGE}`));
    }
    return [head, ...rows];
  }

  render(cx) {
    const t = theme();
    const filters = [{ id: "all", short: "Todas" }, ...KINDS];
    const body = this.loading ? [div().px(12).py(6).text_size(12).text_color(t.dim).child("Lendo projetos do Claude…")]
      : this.error ? [div().px(12).py(6).text_size(12).text_color(t.ansi1).child(this.error)]
      : [...this.boardRows(t), ...this.cloudRows(t), ...this.projects.flatMap((p) => this.projectRows(p, t))];
    const empty = !this.loading && !this.error && !body.length;
    return v_flex().size_full().min_h(0).font_family(FONT).text_size(13).text_color(t.foreground).bg(`${t.chrome}e0`)
      .child(h_flex().h(36).flex_none().px(12).gap(8).items_center().border_b(1).border_color(t.border)
        .child(div().flex_1().text_size(15).text_color(t.accent).child("Administração"))
        .child(this.chip("new-project", "+ Projeto", false, t, (cx) => this.newProject(cx))))
      .child(h_flex().flex_none().px(10).py(6).gap(4).border_b(1).border_color(t.border)
        .children(filters.map((f) => this.chip(`f-${f.id}`, f.short, this.filter === f.id, t, (cx) => { this.filter = f.id; cx.notify(); }))))
      .child(v_flex().flex_1().min_h(0).py(4).gap(1).overflow_y_scrollbar().mode("always")
        .children(body)
        .when(empty, (el) => el.child(div().px(12).py(6).text_size(12).text_color(t.dim)
          .child(this.filter === "all" ? "Nenhum projeto do Claude ainda." : "Nada marcado com essa categoria."))));
  }
}
