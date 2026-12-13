# Relatório final de aceite — limpeza de código morto

**Versão candidata:** branch `claude/dead-code-cleanup`, commits `a5a5111` → `83ad7d5` (mais os documentos), sobre a `main` `0eb3034`. **Sem merge, deploy ou publicação.**

## Parecer
**HOLD:** a limpeza está tecnicamente comprovada no que pôde ser testado. Tudo o que foi executado ficou igual à baseline e 0 regressões permanecem abertas. Mas as jornadas autenticadas, os E2E e os testes de backend não puderam ser executados (sem acesso ao Supabase nem contas de teste). Vira **GO TÉCNICO** quando o Rodrigo, ou um ambiente com backend, rodar as jornadas autenticadas na branch.

## Respostas
1. **Candidatos identificados:** 1.343 arquivos e 45 dependências (Knip), além de mais de 1.900 exports e tipos não usados (não tratados: refatoração de outra natureza).
2. **Removidos:** 610 arquivos (176 mil linhas) e 14 dependências (294 pacotes instalados a menos).
3. **Preservados por segurança:** 733 arquivos:
   - 549 INVESTIGAR: referência em rotas, `registry.ts`, i18n ou CommandPalette, ou alcançáveis por testes;
   - 179 em área protegida (classe D): `ui/`, integrações, testes, segurança, auth, PWA;
   - 5 PRESERVAR: falsos positivos e allowlist;
   - além de 31 dependências.
4. **Arquivos alterados:** 610 excluídos (lista em REMOVAL_LOG.csv), `package.json`, `package-lock.json` e os documentos em `docs/cleanup/`. Nenhum arquivo existente foi editado.
5. **Dependências removidas:** ver DEPENDENCY_ANALYSIS.md.
6. **Ganhos comprovados:**
   - código-fonte em `src/`: -20% de arquivos e -21,6% de linhas;
   - 301 pacotes a menos no lockfile;
   - 4 erros de `tsc` e 93 erros de lint eliminados junto com o código morto.
   - **Sem** ganho de bundle ou tempo de carregamento: o código removido já não entrava no build.
7. **Regressões encontradas:** 1 (testes que leem hooks por nome).
8. **Regressões corrigidas:** 1, antes do commit.
9. **Jornadas essenciais:** as públicas são idênticas (navegador real, 463 rotas). As autenticadas **não foram verificadas**.
10. **Controles de segurança:** preservados. Auth, RLS, segurança, kill-switch, backup e recovery foram excluídos do escopo; nenhuma migration, edge function ou política foi tocada.
11. **Agentes e integrações:** nenhum arquivo alcançável por `modules/registry.ts`, rotas ou edge functions foi removido; os testes de IA existentes passam. Não houve teste com modelo real.
12. **Risco residual:** baixo a moderado, restrito a código acionado só após login por um mecanismo que nem o grafo nem a busca textual detectam. Mitigado por tsc e build.
13. **Versão candidata:** `claude/dead-code-cleanup` (HEAD informado no CHECKPOINT_FINAL.md).
14. **Rollback:** ROLLBACK_PLAN.md (`git revert` por lote ou não fazer o merge).
15. **Aprovação técnica:** HOLD, pelo motivo acima.
16. **Decisões do Rodrigo:**
    - rodar as jornadas autenticadas e decidir o merge na `main`. Atenção: o merge na `main` sincroniza com o Lovable;
    - autorizar uma segunda campanha para os 549 "INVESTIGAR" (exige limpar rotas, `registry.ts` e `legacy-redirects`);
    - decidir os 179 itens protegidos (por exemplo, componentes `ui/` sem uso);
    - corrigir o achado da tela de login (CDN do HDR);
    - excluir as 1.660 branches antigas do GitHub (bloqueado nesta sessão; backup entregue).

## Prevenção (proposta; não implementada sem autorização)
- Adicionar `knip` como devDependency, com o script `npm run deadcode:report`, em modo **somente relatório** no CI. Não deve bloquear o CI nem excluir nada automaticamente.
- Definition of Done: uma remoção de funcionalidade deve remover rota, entrada no `registry.ts`, i18n e testes no mesmo PR.
- Testes que leem arquivos por nome devem falhar (e não fazer `continue`) quando o arquivo some.
- Desligar as automações que geram branches `copilot/*` em massa (são 1.616 hoje).
