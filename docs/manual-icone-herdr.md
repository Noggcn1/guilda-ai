# Manual: trocar o ícone do HERDR pelo Solarius (Windows)

Passo a passo para que o HERDR mostre o ícone da guilda (Solarius) na barra de tarefas, no título da prévia da
janela e no Explorer. Os arquivos ficam em `herdr/icone/` da skill:

| Arquivo | O que é |
| --- | --- |
| `solarius.ico` | Ícone em 7 tamanhos (16 a 256 px), o que vai dentro do executável |
| `solarius.png` | A imagem original, para atalhos, docs e outros usos |
| `trocar-icone-herdr.ps1` | Script que troca o ícone embutido no `herdr-app.exe` |

## Por que precisa editar o executável

O HERDR não tem configuração de ícone. A janela pega o ícone de dentro do próprio `herdr-app.exe`, de um recurso
chamado grupo de ícone 1. Trocar só o ícone do atalho muda o botão da barra de tarefas, mas o ícone pequeno no título
da prévia continua o antigo. Por isso o script troca o ícone dentro do executável.

O script usa as funções do próprio Windows (`BeginUpdateResource` e `UpdateResource`). Não precisa instalar nem
baixar nada, nem o `rcedit`.

## 1. Fechar o HERDR

Feche todas as janelas do HERDR. O script se recusa a rodar com o `herdr-app` aberto. Os processos `herdr-core` podem
continuar rodando, porque são outro executável.

## 2. Rodar o script

```powershell
& "<pasta da skill>\herdr\icone\trocar-icone-herdr.ps1"
```

Por padrão ele usa `%LOCALAPPDATA%\Programs\herdr-app\herdr-app.exe` e o `solarius.ico` da mesma pasta do script.
Para outro caminho ou outro ícone, use `-Exe "<caminho do exe>"` e `-Ico "<caminho do .ico>"`.

O que ele faz:

1. Na primeira vez, guarda uma cópia do original em `herdr-app.exe.original-backup`, ao lado do exe. Nas próximas
   vezes, não sobrescreve essa cópia.
2. Apaga do exe as imagens do ícone antigo e grava as do `.ico` novo, no mesmo grupo e no mesmo idioma.
3. Termina com uma linha como `Grupo 1 (língua 1033): 6 ícones antigos trocados por 7 novos.`

## 3. Atualizar o cache de ícones do Windows

O Windows guarda uma cópia do ícone de cada programa e pode continuar mostrando o antigo:

```powershell
ie4uinit.exe -show
```

Se o ícone antigo continuar aparecendo, reinicie o Explorer. A barra de tarefas some por alguns segundos e volta:

```powershell
Stop-Process -Name explorer -Force
```

## 4. Conferir

Abra o HERDR e passe o mouse no botão da barra de tarefas. O ícone pequeno ao lado de "Herdr", no título da prévia,
deve ser o Solarius. Para conferir sem depender do cache, extraia o ícone do exe:

```powershell
Add-Type -AssemblyName System.Drawing
[System.Drawing.Icon]::ExtractAssociatedIcon("$env:LOCALAPPDATA\Programs\herdr-app\herdr-app.exe").ToBitmap().Save("$env:TEMP\icone-herdr.png")
```

## Depois de atualizar o HERDR

Cada atualização instala um `herdr-app.exe` novo, com o ícone antigo. Feche o HERDR e repita os passos 2 e 3.

A cópia `herdr-app.exe.original-backup` continua sendo a da versão antiga. Para guardar uma cópia da versão nova,
apague a antiga antes de rodar o script.

## Voltar atrás

Feche o HERDR e copie a cópia por cima do exe:

```powershell
$p = "$env:LOCALAPPDATA\Programs\herdr-app"
Copy-Item "$p\herdr-app.exe.original-backup" "$p\herdr-app.exe" -Force
```

## Avisos

- **Assinatura digital:** o `herdr-app.exe` original é assinado. Qualquer edição remove a assinatura e o exe passa a
  ser "NotSigned". Em geral o Windows não reclama de um programa já instalado. Se aparecer um aviso do SmartScreen ou
  do antivírus, é por isso. Volte à cópia se for um problema.
- **Risco de não abrir:** é pequeno. Se o HERDR não abrir depois da troca, restaure a cópia como em "Voltar atrás".
- **Outro ícone:** gere um `.ico` com vários tamanhos (16, 24, 32, 48, 64, 128 e 256 px) e passe em `-Ico`. Um `.ico`
  com um tamanho só fica borrado nos outros tamanhos.
