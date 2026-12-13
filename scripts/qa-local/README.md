# QA local isolado

Sobe um Supabase **local** (Docker, 127.0.0.1) com dados sintéticos e aponta o app para ele. Nunca usa a produção.

```bash
bash scripts/qa-local/setup.sh            # monta ou atualiza
bash scripts/qa-local/setup.sh --reset    # descarta a base local e monta do zero
npx vite --mode qa                        # app contra o QA local
```

O script grava `.env.qa.local`, que o git ignora. O modo `qa` recusa iniciar se essas variáveis apontarem para o projeto de produção (`src/integrations/supabase/qa-target.ts`). Os outros modos continuam usando o cliente de produção, sem nenhuma mudança.

- **Usuário sintético:** `qa.sintetico@example.test`.
- **Senha:** gerada em `.qa-local/qa-user.pass`.
- **Testes E2E com login:** `TEST_USER_EMAIL=qa.sintetico@example.test TEST_USER_PASSWORD="$(cat .qa-local/qa-user.pass)"`.

## Por que existe o `reconcile-schema.mjs`

Parte do histórico em `supabase/migrations` não aplica mais numa base vazia. As causas são ordem de criação, tabelas criadas antes com outras colunas e funções que não existem. O script aplica todas as migrações que funcionam e lista as que falham em `.qa-local/report/migrations-failed.txt`.

Depois, `reconcile-schema.mjs` completa a base com as tabelas, colunas e enums descritos em `src/integrations/supabase/types.ts`, que é gerado do projeto real, além das chaves estrangeiras listadas em `Relationships` (criadas `NOT VALID`). Sem elas, os embeds do PostgREST (`organization:organizations(...)`) devolvem 400 só no QA. As tabelas criadas por ele recebem uma política permissiva para usuários autenticados. **Por isso a saída serve só para QA local, nunca para uma base compartilhada.**

## Limitações conhecidas

- **Sem edge functions, realtime nem e-mail:** fluxos de IA e notificações não são exercitados. O cliente tenta abrir o WebSocket do realtime e registra erro 503 no console; testes E2E que exigem console sem erros falham por isso só no QA local.
- **Funções RPC:** as funções que só existem nas migrações que falham não são recriadas. Hoje as que o app chama são `match_mmi_jobs` e `verify_audit_chain_integrity`.
- **Políticas RLS:** as das tabelas recriadas não são as de produção. Não use o QA local para validar permissões.

## Testes de segurança contra o backend

`tests/security/supabase-access.spec.ts` verifica RLS, token inválido, política de notificações, injeção em filtro, ausência de hash de senha, revogação do refresh token e evidência PEOTRAM privada contra a API real do Supabase. Só roda com host loopback em `.env.qa.local`; em qualquer outro alvo, a suíte é pulada.
