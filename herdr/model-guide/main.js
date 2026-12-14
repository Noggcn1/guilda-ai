// Guia de modelos da guilda: qual modelo e nível usar por dificuldade, da IA do personagem.
// Aberto pelo 📖 do cartão (traveler-agents) com openOverlay({ mod: "model-guide", props: { app } }).
import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, props, theme } from "herdr";

const FONT = "Cascadia Mono";
const CLAUDE = [
  ["#7bc67b", "★", "Trivial: texto, ajuste pequeno", "Haiku · low"],
  ["#7bc67b", "★★", "Simples: poucos arquivos", "Sonnet · low"],
  ["#f2c14e", "★★★", "Média: feature comum", "Sonnet · medium"],
  ["#e57373", "★★★★+", "Difícil: segurança, pagamento, arquitetura", "Opus · medium"],
];
const CODEX = [
  ["#7bc67b", "★", "Trivial: texto, ajuste pequeno", "low"],
  ["#7bc67b", "★★", "Simples: poucos arquivos", "low"],
  ["#f2c14e", "★★★", "Média: feature comum", "medium"],
  ["#e57373", "★★★★+", "Difícil: segurança, pagamento, arquitetura", "high"],
];

export default class ModelGuide extends View {
  render() {
    const t = theme();
    const p = props() ?? {};
    const codex = p.app === "codex";
    const cor = codex ? "#b39ddb" : t.accent;
    const fechar = () => { if (p.overlay) closeOverlay(p.overlay); };
    const row = ([borda, estrelas, quando, uso]) => v_flex().w_full().gap(2).pl(8).py(4).border_l(3).border_color(borda)
      .child(h_flex().gap(8).items_center()
        .child(div().flex_none().w(64).text_size(14).text_color("#f2c14e").child(estrelas))
        .child(div().flex_1().text_size(14).font_semibold().text_color(cor).child(uso)))
      .child(div().text_size(12).text_color(t.dim).child(quando));
    return v_flex().size_full().gap(8).p(16).font_family(FONT).text_color(t.foreground)
      .child(h_flex().w_full().items_center().gap(8)
        .child(div().flex_1().text_size(16).font_semibold().child(`📖 Guia de modelos · ${codex ? "Codex" : "Claude"}`))
        .child(div().id("fechar").flex_none().px(8).py(2).cursor_pointer().text_size(14).text_color(t.dim)
          .hover((s) => s.text_color(t.foreground)).tooltip("Fechar (Esc)").on_click(fechar).child("✕")))
      .children((codex ? CODEX : CLAUDE).map(row))
      .child(div().pt(4).text_size(12).text_color(t.dim).child(codex
        ? "Menos token: low < medium < high < xhigh. Troque no seletor do cartão (reabre o Codex)."
        : "Menos token: Haiku < Sonnet < Opus · low < medium < high. Troque no seletor do cartão."))
      .child(div().text_size(12).text_color(t.dim).child("Abas de missão já abrem no nível certo (🔒)."));
  }
}
