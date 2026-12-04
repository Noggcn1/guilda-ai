# Decisões

Uma entrada por decisão, a mais recente em cima. As que vêm com a guilda explicam o porquê das regras
do sistema (estão no `AGENTS.md`); acrescente aqui as decisões da sua guilda.

## Gasto de tokens em % (sistema)
- **Decisão:** o gasto de cada sessão aparece em % da janela de 5h (e da semana), além do total de tokens:
  no cartão do herói, no fim de cada resposta do Claude (statusLine) e no aviso de thread concluída, que
  também vai para a central da dungeon.
- **Por quê:** o número de tokens sozinho não diz quanto do limite foi usado; a % da janela mostra o custo real.

## Dungeon: central, threads com nível próprio e relatório (sistema)
- **Decisão:** a central da dungeon coordena e só ela cria threads, quando a pessoa pede. Cada thread tem a
  própria IA e dificuldade (`(agente ★N)` na linha), abre embaixo da central ou numa aba própria, mantém o
  estado (fazendo, aguardando, concluida) e, ao concluir, deixa um relatório no Andamento que é enviado à central.
- **Por quê:** uma parte leve não deve gastar como a parte pesada, e a central mantém o panorama sem fazer
  o trabalho das threads.

## Missões pela IA, nível pela dificuldade e regras em qualquer pasta (sistema)
- **Decisão:** a IA cria a missão e define a dificuldade; as estrelas só sobem quando a pessoa pede algo
  mais aprofundado. O ⚔ Herói abre a IA no modelo e esforço da dificuldade, e nas abas de missão o seletor
  de modelo fica travado (troca livre só em aba normal). As regras da guilda valem em qualquer pasta por uma
  linha curta nas instruções globais do Claude e do Codex (`ligar.mjs`), sem importar o AGENTS.md inteiro.
- **Por quê:** gastar menos tokens em tarefas simples e manter o padrão sem depender de lembrar de trocar modelo.

## Laboratório com revisão de brechas (sistema)
- **Decisão:** no Laboratório a IA pergunta nome e objetivo e, a cada versão, revisa brechas (segurança,
  ativação, casos que faltam, clareza, universalidade, teste). Brecha de segurança bloqueia a geração.
- **Por quê:** skill e plugin rodam com as permissões da IA; um erro vira problema em todo uso.

## Skills e plugins livres, central opcional (sistema)
- **Decisão:** a guilda não instala nem exige skills ou plugins. O Grimório só lista o que cada pessoa
  já tem; instalar mais fica na máquina dela. A central automática (mover skills pessoais para
  `skills/` e ligar nas IAs) é opcional, por máquina e desligada por padrão.
- **Por quê:** cada pessoa tem as próprias skills e plugins; nada deve ser imposto.

## Sem IA como coautora (sistema)
- **Decisão:** commits e PRs não levam a IA como coautora (sem `Co-Authored-By`).
- **Por quê:** o histórico mostra quem é responsável pelo trabalho.

## Dois repositórios: skill e base (sistema)
- **Decisão:** a lógica genérica (modelo, instalador, painéis do HERDR, regras) fica no repositório da
  skill, sem caminhos nem dados pessoais; os dados reais (tarefas, sessões, decisões, projetos) ficam num
  repositório privado da base. Mudança de regra atualiza os dois.
- **Por quê:** manter o registro versionado e seguro sem expor dados pessoais.

## Projetos como galhos da guilda (sistema)
- **Decisão:** cada projeto tem o próprio repositório; a guilda guarda só a ficha
  (`projetos/<nome>/`), as missões (`projeto:`) e as sessões/threads. No repositório do projeto
  vão apenas README.md e AGENTS.md de qualidade.
- **Por quê:** o projeto não fica poluído com o registro de trabalho e quem clonar só o projeto
  consegue seguir.

## Base em Markdown, em pasta escolhida na instalação (sistema)
- **Decisão:** tarefas, regras e contexto compartilhado ficam em Markdown numa pasta que o instalador
  pergunta; nenhum caminho de disco é fixo.
- **Por quê:** um lugar único que Claude, Codex e outras IAs leem, que o HERDR mostra no painel e que
  funciona em qualquer máquina.
