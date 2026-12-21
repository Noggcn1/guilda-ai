# Manual: instalar o Claude Code e o Codex (Windows)

Opcional, por pessoa. A guilda funciona com qualquer um dos dois; instale o que for usar.

## 1. Pré-requisitos

- Node.js LTS (para o Codex e para os scripts da guilda): `winget install --id OpenJS.NodeJS.LTS -e`
- Git: veja `manual-git-github.md`.

## 2. Claude Code

```powershell
irm https://claude.ai/install.ps1 | iex
```

Alternativa: `npm install -g @anthropic-ai/claude-code`. Rode `claude` e entre com a sua conta quando pedir.

## 3. Codex

```powershell
npm install -g @openai/codex
```

Rode `codex` e entre com a sua conta. Confira os comandos atuais na documentação oficial de cada ferramenta (os
comandos acima podem mudar; não verificados hoje).

## 4. Ligar à guilda

O instalador da skill (`node install.mjs`) acrescenta a linha da guilda nas instruções globais das duas IAs. Depois
reinicie o HERDR para o ⚔ Herói abrir cada IA no nível certo.
