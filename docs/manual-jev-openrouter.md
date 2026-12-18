# Manual: conectar o Jev (TypeSafe) pelo OpenRouter

O Jev dá julgamentos estruturados (por exemplo, de ★1 a ★5) pelo endpoint *Decisions* do OpenRouter. A guilda usa
o Jev para escolher o nível da fase de plano de uma missão e o ★N de cada thread nova de dungeon.
Nenhuma chave ou dado pessoal vai neste arquivo.

## 1. Criar a chave no OpenRouter

1. Crie a conta em [openrouter.ai](https://openrouter.ai) e adicione créditos (o Jev cobra por chamada, centavos).
2. **Settings → Keys → Create Key**. Copie a chave (`sk-or-...`). Se quiser, defina um limite de gasto nela.

## 2. Guardar a chave como variável de ambiente

Windows (PowerShell, variável do usuário):

```powershell
[Environment]::SetEnvironmentVariable("OPENROUTER_API_KEY", "<cole-a-chave>", "User")
```

Linux/macOS: exporte `OPENROUTER_API_KEY` no perfil do shell ou use um gerenciador de segredos.
Reabra terminal e HERDR. (No Windows, o painel da guilda também lê a variável direto do registro do usuário.)

## 3. Instalar a skill `jev-openrouter`

Pré-requisitos: Git e Python 3.

```bash
npx skills add alexadark/jev-openrouter-skill --skill jev-openrouter
# ou, manual:
git clone https://github.com/alexadark/jev-openrouter-skill ~/.claude/skills/jev-openrouter   # Claude Code
git clone https://github.com/alexadark/jev-openrouter-skill ~/.codex/skills/jev-openrouter    # Codex
```

O painel procura a skill em `<base>/skills/jev-openrouter`, `~/.claude/skills/jev-openrouter` ou
`~/.codex/skills/jev-openrouter` (precisa de `scripts/jev_decide.py`).

## 4. Testar

```bash
python3 <pasta-da-skill>/scripts/jev_decide.py --dry-run --request-file pedido.json   # valida sem gastar
node <herdr>/mods/guild-menu/board.mjs jev <arquivo-da-missao>.md                     # nota real de ★1 a ★5
```

A resposta traz `estrelas` (1 a 5), a nota bruta, a confiança e o custo.

## 5. Como a guilda usa as estrelas

- **Plano (Solo) e central da dungeon:** abrem no modelo das estrelas que o Jev der ao plano, pela tabela
  "Dificuldade → modelo e fluxo" do `AGENTS.md`. Não existe regra de sempre usar o modelo mais alto para analisar.
- **Thread nova:** `board.mjs jev <arquivo> "<foco>"`; as estrelas viram o ★N da thread.
- **Execução:** thread leve, no máximo no modelo do ★3.
- O Jev só sugere: as estrelas dele não mudam a `dificuldade` da missão.
- Sem a skill, a chave ou a rede, o painel usa o nível da missão e avisa.

## 6. Triagem: falta informação e risco

`node <herdr>/mods/guild-menu/board.mjs triagem "<texto do pedido>"` devolve `falta` e `risco`, cada um com `alerta`
(sim ou não) e `p` (0 a 1). O `board.mjs jev <arquivo>` faz o mesmo com título, Objetivo, Contexto e Critérios da missão, e
o painel mostra o aviso e o repassa à IA. Não bloqueia nem muda a dificuldade da missão; com alerta de risco, o plano abre no mínimo em ★3. O texto é enviado ao OpenRouter:
não inclua dados de cliente nem segredos. Cortes em `TRIAGEM`, no `board.mjs`.

### Como escrever um pedido que a triagem entende

A triagem só vê o texto. Pedido vago gera alerta de falta (nos testes: 0,95); o mesmo pedido com as quatro linhas do `## Contexto` preenchidas caiu para 0,01. As partes vão rotuladas (`[Título]`, `[Objetivo]`, `[Contexto]`, `[Critérios de pronto]`) e as linhas vazias do modelo não são enviadas.

1. **Situação atual:** onde estamos hoje (tela, arquivo, sistema).
2. **O que mudar:** a mudança exata, sem "melhorar".
3. **Ambiente:** produção ou teste. Mexer em dinheiro, acesso ou dados reais em produção liga o alerta de risco.
4. **Como conferir:** o que a pessoa vê quando estiver pronto.

Se o alerta de falta ligar, a IA pergunta o que sobrou, grava no Contexto e roda `board.mjs triagem <arquivo>` para conferir.

### Contexto do projeto (opcional)

Na ficha `projetos/<nome>/projeto.md`, a linha `resumo-jev: ERP de cobrança em produção real, cerca de 300 clientes` (até 200 caracteres) vai ao Jev como `[Projeto]`. Ele só recebe o que a pessoa escrever ali: nada de dados de cliente, nomes pessoais ou segredos. Sem a linha, nada do projeto é enviado.

### Medir e ajustar os cortes

- Ao abrir a missão, o `board.mjs jev` grava no Andamento: `(jev): Triagem: falta p=0.10 ok · risco p=0.99 alerta`.
- Ao concluir, a pessoa diz se o alerta estava certo e a IA registra: `board.mjs triagem-nota <arquivo> <falta|risco> <certo|falso|perdido>` (`perdido` = devia ter alertado e não alertou).
- `board.mjs triagem-relatorio` conta os vereditos por alerta e sugere subir o corte (muitos alarmes falsos) ou baixá-lo (alerta perdido). Só sugere a partir de 5 vereditos. Os cortes ficam em `TRIAGEM`, no `board.mjs`, e quem muda é a pessoa.

## Problemas comuns

| Sintoma | Causa provável |
|---|---|
| `OPENROUTER_API_KEY não definida` | variável criada depois de abrir o HERDR: reabra-o |
| `skill jev-openrouter não instalada` | pasta da skill fora dos caminhos acima ou sem `scripts/jev_decide.py` |
| `Python 3 não encontrado` | instale o Python 3 e deixe `python`/`py` no PATH |
| erro 402/401 | sem créditos ou chave revogada no OpenRouter |

## Consentimento e dados enviados

O Jev começa desligado. Após ler esta seção, use `node herdr/guild-menu/board.mjs consentimento sim` para autorizar neste perfil ou `consentimento nao` para revogar. A preferência fica em ~/.config/guilda-ai/jev.txt e vale também para o Grimório. Na instalação use --jev sim ou --jev nao. Na missão, `jev: nao` impede a chamada inclusive em threads e comparações.

O OpenRouter recebe título (ou nome do arquivo), tipo, dificuldade, forma na análise, Objetivo e Contexto, além de Critérios de pronto na análise ou Próximo passo na thread (até 1.500 caracteres por seção). A thread inclui o foco (até 600 caracteres). Também recebe instruções de classificação e até oito candidatas com nome, descrição e critérios de uso. O Grimório envia nome, descrição e início do SKILL.md para classificação. Evite conteúdo confidencial.

Use `board.mjs candidatas arquivo.md [foco]` sem rede. Com `board.mjs jev arquivo.md --comparar`, veja estrelas, nível e skills sem gravar. A coluna local distingue as skills já salvas das candidatas que a IA ainda precisa avaliar. Jev nulo indica indisponibilidade ou recusa.
