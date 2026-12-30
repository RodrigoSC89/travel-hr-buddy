# Migrações pendentes para produção

Branch `claude/dead-code-cleanup`. As migrações abaixo foram validadas **somente** no Supabase local isolado (`scripts/qa-local`). Nenhuma delas foi aplicada à produção.

**Por que não entram sozinhas.** A produção foi montada a partir das migrações geradas pelo Lovable (`<14 dígitos>_<uuid>.sql`). Arquivos com outro formato, como os destas correções, nunca foram aplicados automaticamente: das 417 tabelas criadas só por arquivos assim, apenas 77 existem nos tipos gerados da produção. Por isso a aplicação precisa ser pedida ao Lovable, com aprovação humana.

| Ordem | Arquivo | O que corrige | Evidência local |
|---|---|---|---|
| 1 | `20261213020000_fix_signup_triggers.sql` | Cadastro de novos usuários falha | Sem a migração, criar usuário dá erro 500. Com ela, cadastro e login funcionam, com papel `employee` |
| 2 | `20261213030000_peotram_evidence_private.sql` | Evidências PEOTRAM públicas por URL | URL pública passa a retornar 400; anônimo não assina; URL assinada de usuário logado retorna 200 |
| 3 | `20261213040000_restrict_open_policies.sql` | Anônimos liam e alteravam checklists e versões de documentos e criavam notificações | Anônimo: leitura vazia e inserção 401. Logado: mesmo acesso de antes |
| 4 | `20261230140000_home_summary_rpc.sql` | Página inicial fazia 21 leituras separadas para os contadores dos painéis (sala de situação, radar operacional, risco por embarcação) | Requisições na página inicial: 114 → 94. Contagens conferidas contra as leituras antigas no mesmo banco local |

Detalhes da migração 1: `handle_new_user_role()` insere o papel `'user'`, que não existe no enum `user_role` (os tipos gerados da produção não o listam), e não trata erro. Por isso todo cadastro posterior a 25/02/2026 deve estar falhando. É uma hipótese de alta probabilidade, ainda não verificada na produção.

## Migração 4 (rodada 11)

- **O que faz:** cria a função `public.get_home_summary()`, que devolve num único JSON as contagens dos painéis da página inicial. É `SECURITY INVOKER`: cada contagem respeita as permissões de quem chama, como as leituras separadas faziam. Sem valores padrão: fonte vazia devolve total 0 e o app mostra "—".
- **Ordem:** independente. O app usa a função quando ela existe e volta às leituras separadas quando não existe; pode ser aplicada antes ou depois da publicação.
- **Conferência depois de aplicar:** a página inicial abre com os mesmos números; no navegador, aparece uma chamada `rpc/get_home_summary` no lugar das leituras de `soc_alerts`, `compliance_items` e similares.
- **Reversão:** `DROP FUNCTION IF EXISTS public.get_home_summary();` (o app volta sozinho às leituras separadas).

## Situação em 13/12/2026

- **Código:** a branch foi mesclada na `main` do GitHub (PR #1709, merge `520c014`).
- **Lovable sem sincronizar:** o repositório interno do Lovable parou no commit `7c1572e`, de 28/02/2026. Nem os commits de novembro nem o merge de 13/12 chegaram. Por isso:
  - o site publicado continua com o código de fevereiro;
  - publicar agora pelo Lovable republicaria esse código antigo;
  - pedir as migrações ao agente do Lovable faria ele gravar arquivos num repositório defasado, com efeito desconhecido sobre a `main`.
- **Banco:** o Supabase de produção é externo ao Lovable Cloud. O conector não consegue consultá-lo diretamente.

### Ordem recomendada

1. **Reconectar o GitHub no editor do Lovable.** No projeto, abra a integração do GitHub. Confira:
   - se o repositório conectado é este;
   - se o app do Lovable no GitHub ainda tem acesso a ele.

   Reconecte, se for o caso, e aguarde o último commit da `main` aparecer no histórico do projeto.
2. **Migrações 1 e 3:** podem ser aplicadas a qualquer momento, porque não dependem do código.
3. **Publicar** o código novo. Ele funciona com o bucket público ou privado.
4. **Migração 2:** só depois da publicação. Se for aplicada antes, as fotos PEOTRAM deixam de abrir no código antigo.

Alternativa sem depender do Lovable para o SQL: colar cada arquivo no SQL Editor do Supabase da produção, na mesma ordem. Nesse caminho não há gravação de arquivo no repositório.

## Como aplicar (exige sua aprovação)

1. **Antes:** confirme no painel do Lovable Cloud que existe um backup recente do banco.
2. No chat do projeto no Lovable, peça para executar como migração o conteúdo de cada arquivo, **na ordem da tabela**, colando o SQL. O Lovable pede aprovação antes de executar.
3. **Depois de cada uma**, confira:
   - **1:** crie uma conta de teste e verifique que o cadastro conclui.
   - **2:** uma foto anexada em auditoria PEOTRAM aparece para o usuário logado e a URL pública antiga não abre.
   - **3:** checklists e documentos continuam abrindo para usuários logados.
4. **Reversão:**
   - **1:** restaure a função anterior pelo histórico de migrações.
   - **2:** `UPDATE storage.buckets SET public = true WHERE id = 'peotram-evidence';` mais a política antiga.
   - **3:** `ALTER POLICY ... TO public` em cada política listada no arquivo.

As três migrações são idempotentes: podem ser executadas de novo sem efeito adicional.

## O código do app

As mudanças de app desta branch (URLs assinadas das evidências, chamadas de IA corrigidas, sessão preservada ao recarregar, endpoints centralizados, acessibilidade dos botões) chegam à produção só com merge e publicação. As duas coisas dependem da sua autorização.

**Ordem segura:** aplique a migração 2 **junto** com a publicação do código, porque o código novo exibe as fotos por URL assinada. As migrações 1 e 3 independem do código.
