# Manual: gravar e transcrever reuniões com o Meetily (opcional, por pessoa)

O Meetily grava a reunião (áudio do microfone e do sistema) e transcreve **na própria máquina**, sem enviar áudio para
a nuvem. O Salão da Guilda lista as transcrições locais na aba **Reuniões** e deixa você enviar uma delas ao Claude ou ao
Codex para resumo, decisões e tarefas.

## 1. Qual edição usar

**Use de preferência o Meetily Community** (edição gratuita e de código aberto). É a edição que a guilda adota e testa.
Outras edições só se a pessoa preferir, por conta própria.

## 2. Instalar (a pessoa instala; nenhuma IA instala por conta própria)

1. Baixe o instalador do Meetily Community pelo site oficial do projeto e instale.
2. Na primeira abertura, escolha o modelo de transcrição local (ex.: Whisper). Modelos maiores transcrevem melhor e
   pedem mais da máquina. Confira a integridade do download (SHA-256) quando o projeto publicar o valor.
3. Em preferências, confirme o idioma (automático ou português) e que o áudio dos dois lados está sendo captado.

## 3. Como a guilda enxerga as gravações

- O Salão procura `transcripts.json` na pasta de gravações do Meetily: a pasta definida em
  `recording_preferences.json` (`save_folder`) ou, sem ela, `~/Music/meetily-recordings` (Windows),
  `~/Movies/meetily-recordings` (macOS) ou `~/Documents/meetily-recordings` (Linux).
- A lista é só de leitura: o arquivo não é copiado. O envio ao Claude ou ao Codex é sempre um clique da pessoa.

## 4. O botão 🎙 Reuniões

Fica na barra de cima, ao lado das espadas. **▶ Iniciar no Meetily** abre o app; a gravação e a transcrição começam
dentro dele (o Meetily não tem comando de linha documentado para iniciar sozinho). A lista mostra cada transcrição
com data e tamanho, e os botões enviam ao Claude ou ao Codex ou abrem a pasta.

## 5. Privacidade

- Áudio e transcrição ficam na máquina. Só o que você mandar explicitamente para uma IA sai dela.
- Transcrições podem ter dados de cliente e de terceiros: **não vão para a pasta da guilda nem para repositórios**.
  Registre na missão apenas o resumo e as decisões.
- Avise os participantes quando for gravar.
