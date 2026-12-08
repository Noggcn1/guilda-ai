// Diário da missão (📖 no pergaminho do Salão da Guilda): últimas alterações do Andamento, estado das
// threads e próximo passo, lidos do arquivo da missão. Aberto com
// openOverlay({ mod: "mission-log", props: { path, titulo } }).
import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, props, readTextFile, theme } from "herdr";

// Mesma lista do board.mjs: nome de aventureiro fixo pelo número da thread.
const AVENTUREIROS = ["Aldric", "Brienne", "Corvo", "Dara", "Elric", "Freya", "Gareth", "Hilda", "Ivar", "Juna", "Kael", "Lyra", "Magnus", "Nadia", "Orin", "Petra", "Quill", "Runa", "Soren", "Tess"];
const aventureiro = (n) => AVENTUREIROS[(n - 1) % AVENTUREIROS.length] + (n > AVENTUREIROS.length ? ` ${Math.ceil(n / AVENTUREIROS.length)}` : "");
const FONT = "Cascadia Mono";
const ESTADOS = {
  fazendo: { label: "⚔ Em combate", c: "#ff7a59" },
  aguardando: { label: "⏳ Aguardando ordens", c: "#f2c14e" },
  concluida: { label: "🏆 Conquistada", c: "#4fd18b" },
};

// Linhas de uma seção "## Nome" (até a próxima "## ").
function secao(text, nome) {
  const linhas = text.split(/\r?\n/);
  const i = linhas.findIndex((l) => l.trim().toLowerCase() === `## ${nome}`.toLowerCase());
  if (i < 0) return [];
  const fim = linhas.findIndex((l, k) => k > i && /^## /.test(l));
  return linhas.slice(i + 1, fim < 0 ? undefined : fim).map((l) => l.trim()).filter(Boolean);
}

export default class MissionLog extends View {
  init(_props, cx) {
    this.text = null;
    const p = props() ?? {};
    cx.spawn(async (cx) => {
      this.text = await readTextFile(p.path).catch(() => "");
      cx.notify();
    });
  }

  render() {
    const t = theme();
    const p = props() ?? {};
    const fechar = () => { if (p.overlay) closeOverlay(p.overlay); };
    const titulo = (s) => div().pt(6).text_size(12).text_color(t.dim).child(s.toUpperCase());
    const body = [];
    if (this.text === null) body.push(div().text_size(13).text_color(t.dim).child("Abrindo o diário…"));
    else if (!this.text) body.push(div().text_size(13).text_color(t.dim).child("Não consegui ler o arquivo da missão."));
    else {
      const prox = secao(this.text, "Próximo passo");
      body.push(titulo("Próximo passo"), div().text_size(13).child(prox.join(" ") || "—"));
      const threads = secao(this.text, "Threads").filter((l) => l.startsWith("-"));
      if (threads.length) {
        body.push(titulo(`Threads (${threads.length})`));
        threads.forEach((l, i) => {
          const m = l.match(/^-\s+(?:\[(\w+)\]\s*)?(?:\d{4}-\d{2}-\d{2})?\s*(?:\(([^)]+)\))?\s*:?\s*(.*)$/);
          const est = ESTADOS[m?.[1]] ?? ESTADOS.aguardando;
          body.push(h_flex().gap(8).items_center()
            .child(div().flex_none().text_size(13).child(aventureiro(i + 1)))
            .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).child(`${m?.[3] ?? l}${m?.[2] ? ` · ${m[2]}` : ""}`))
            .child(div().flex_none().px(6).rounded(3).border(1).border_color(est.c).text_size(12).text_color(est.c).child(est.label)));
        });
      }
      // Andamento: o mais recente primeiro (as linhas são acrescentadas no fim).
      const and = secao(this.text, "Andamento").filter((l) => l.startsWith("-")).reverse().slice(0, 20);
      body.push(titulo("Últimas alterações"));
      if (!and.length) body.push(div().text_size(13).text_color(t.dim).child("Nada registrado ainda."));
      for (const l of and) {
        const rel = /relat[óo]rio da thread/i.test(l);
        body.push(div().pl(6).border_l(2).border_color(rel ? "#4fd18b" : t.border).text_size(13)
          .text_color(rel ? "#4fd18b" : t.foreground).child(l.replace(/^-\s*/, "")));
      }
    }
    return v_flex().size_full().gap(4).p(16).font_family(FONT).text_color(t.foreground)
      .child(h_flex().w_full().items_center().gap(8).pb(4).border_b(1).border_color(t.border)
        .child(div().flex_1().min_w(0).truncate().text_size(16).font_semibold().child(`📖 Diário · ${p.titulo ?? "missão"}`))
        .child(div().id("fechar").flex_none().px(8).py(2).cursor_pointer().text_size(14).text_color(t.dim)
          .hover((s) => s.text_color(t.foreground)).tooltip("Fechar (Esc)").on_click(fechar).child("✕")))
      .child(v_flex().id("diario").flex_1().min_h(0).gap(4).overflow_y_scrollbar().children(body));
  }
}
