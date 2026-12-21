// Fundo do salão da guilda, compartilhado pelo Salão da Guilda, Grimório e Laboratório
// (cada painel tem uma cópia deste arquivo; as peças ficam em mods/guild-menu/art).
// Parede e chão são blocos que acompanham o tamanho do painel (uma imagem única fica encaixada
// e deixa faixa vazia); janela, estandartes, tochas e tapete têm tamanho fixo.
import { div, image } from "gpui-kit";
import { h_flex } from "gpui-base";

const A = "mods/guild-menu/art";
const FLOOR = 130;

export function salao() {
  const at = (el) => el.absolute();
  const planks = Array.from({ length: 30 }, (_, i) => at(div()).top(0).bottom(FLOOR).left(i * 40).w(2).bg("#120a07"));
  const boards = Array.from({ length: 9 }, (_, i) => at(div()).left(0).right(0).bottom(FLOOR - 4 - i * 16).h(2).bg("#160d09"));
  const centered = (el, top) => at(h_flex()).left(0).right(0).top(top).justify_center().child(el);
  return at(div()).inset_0().overflow_hidden().opacity(0.55).bg("#1e130f")
    .children(planks)
    .child(at(div()).left(0).right(0).top(0).h(18).bg("#3b2418"))
    .child(at(div()).left(0).right(0).top(18).h(4).bg("#120a07"))
    .child(at(div()).left(0).top(0).bottom(FLOOR).w(12).bg("#33201a"))
    .child(at(div()).right(0).top(0).bottom(FLOOR).w(12).bg("#33201a"))
    .child(at(div()).left(0).right(0).bottom(FLOOR - 8).h(8).bg("#3b2418"))
    .child(at(div()).left(0).right(0).bottom(0).h(FLOOR - 8).bg("#1d110c"))
    .children(boards)
    .child(at(h_flex()).left(0).right(0).bottom(0).justify_center().child(image(`${A}/tapete.svg`).w(160).h(124)))
    .child(centered(image(`${A}/luz.svg`).w(460).h(460), 60))
    .child(centered(image(`${A}/janela.svg`).w(132).h(142), 70))
    .child(at(image(`${A}/estandarte-vermelho.svg`).w(56).h(120)).top(40).left(24))
    .child(at(image(`${A}/estandarte-azul.svg`).w(56).h(120)).top(40).right(24))
    .child(at(image(`${A}/luz.svg`).w(240).h(240)).top(360).right(-104))
    .child(at(image(`${A}/tocha.svg`).w(14).h(30)).top(470).right(20))
    .child(at(image(`${A}/luz.svg`).w(240).h(240)).bottom(FLOOR + 40).left(-104))
    .child(at(image(`${A}/tocha.svg`).w(14).h(30)).bottom(FLOOR + 150).left(20));
}
