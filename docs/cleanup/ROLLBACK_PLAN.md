# Plano de rollback

Todo o trabalho está na branch `claude/dead-code-cleanup`. A `main` não foi alterada, e o Lovable e a produção não foram tocados.

| Lote | Commit | Conteúdo |
|---|---|---|
| 3 | a5a5111 | 243 componentes, hooks e páginas |
| 5 | e6304c1 | 191 utilitários, serviços e IA |
| 3b | 8bc8832 | 118 arquivos que ficaram órfãos |
| 3c | b9fa8c1 | 58 arquivos legados citados apenas em docs ou comentários |
| 6 | 83ad7d5 | 14 dependências |

- **Reverter um lote:** `git revert <commit>` (para o lote 6, rodar depois `npm ci`).
- **Restaurar um arquivo:** `git checkout 0eb3034 -- <caminho>` (o comando de cada arquivo está em REMOVAL_LOG.csv).
- **Descartar tudo:** não fazer o merge da branch. A `main` continua em `0eb3034`.
- **Demonstração:** o rollback foi exercitado na prática durante a campanha. Quatro hooks removidos no lote 3b foram restaurados com `git restore` a partir do commit base, e os 30 testes de `production-hooks.test.ts` voltaram a passar.

Backup das 1.663 branches do GitHub (antes da tentativa de limpeza do repositório): arquivo `nauti-one-todas-branches.bundle`, entregue ao Rodrigo. Restaurar com `git clone <bundle>` e depois `git push origin 'refs/heads/*'`.
