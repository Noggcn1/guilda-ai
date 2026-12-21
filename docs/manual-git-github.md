# Manual: instalar o Git e o GitHub CLI (Windows)

Necessário para a guilda (hook de pre-commit, patches do HERDR) e para publicar projetos. Opcional escolher o `gh`.

## 1. Instalar

```powershell
winget install --id Git.Git -e
winget install --id GitHub.cli -e
```

Feche e reabra o terminal; confira com `git --version` e `gh --version`.

## 2. Identificar-se

```bash
git config --global user.name "Seu Nome"
git config --global user.email "seu-email"
gh auth login
```

O `gh auth login` abre o navegador: o login é seu, a IA nunca vê a senha. Commits e pull requests saem só em nome da pessoa
(sem coautoria de IA).

## 3. Guilda e GitHub via MCP

Na base da guilda, ative a trava contra segredos: `git config core.hooksPath .githooks`. Para a IA ler repositórios e PRs
pelo conector, veja `manual-github-mcp.md`. Nunca use `--no-verify`; segredo que subiu tem que ser trocado.
