# Nauti One: análise de experiência do usuário

Data: 12/12/2026 · Branch: `claude/dead-code-cleanup`

## Método

- Navegador real (Chromium): 463 rotas, desktop 1440×900 e iPhone 13. Telas internas visitadas no modo demo do próprio sistema (`/demo`). Os dados reais não carregam porque o Supabase está bloqueado neste ambiente.
- Desempenho medido em rede rápida e em rede de satélite simulada (1,5 Mbps, 600 ms de latência).
- Duas auditorias de código independentes: arquitetura de informação, e consistência de interface. Os achados críticos foram reconferidos no código e no navegador.
- Screenshots em `docs/ux-review/screens/`.

## Diagnóstico em uma frase

O sistema não é confuso por falta de funcionalidade, e sim por excesso de portas para as mesmas coisas:

- **482 rotas** para cerca de 250 telas; 101 URLs extras apontam para telas que já têm endereço próprio;
- **43 painéis do tipo "dashboard/central/hub"**;
- **mais de 20 chats de IA**;
- **4 buscas** que abrem juntas;
- **uma home com 22 telas de rolagem**;
- tudo isso em meio inglês, meio português.

## Números medidos

| Indicador | Valor |
|---|---|
| Rotas (redirecionamentos) | 482 (153) |
| Telas distintas | ~250, das quais só 55 estão no menu |
| Telas que existem em 2 lugares (rota própria e aba de hub) | 57 |
| Dashboards, centrais e hubs | 43 |
| Superfícies de chat de IA (backends diferentes) | ≥ 20 (≥ 8) |
| Altura da home `/command` | 19.684 px no desktop (~22 telas); 37.267 px no celular (~44 telas) |
| Login em rede de satélite | **12,8 s** até o formulário aparecer; 3 MB baixados |
| Componentes com dados "simulados" exibidos como reais | 83 (só 3 avisam o usuário) |
| Componentes que mostram mensagem de erro | 10 de 371 que buscam dados |
| Exclusões sem confirmação | ~25 de 34 |
| Arquivos com tradução (i18n) | 17 de 1.041 |
| Botões só com ícone e sem rótulo (acessibilidade) | 97 |

## Já corrigido nesta branch (bugs claros, baixo risco)

| # | Problema | Efeito para o usuário | Correção |
|---|---|---|---|
| 1 | Login cai em "Erro Inesperado" sem acesso a `raw.githack.com` | Impossível entrar em redes de bordo ou com firewall | HDR hospedado no app e falha da cena 3D contida |
| 2 | Toasts do `useToast()` nunca apareciam (Toaster não montado; 210 arquivos usam) | "Salvo", "Erro ao gerar PDF" etc. eram silenciosos | Toaster montado em `App.tsx` |
| 3 | Ctrl+K abria **4 buscas sobrepostas** (uma em inglês) | Confusão imediata | Uma única busca, a do cabeçalho, em português |
| 4 | `/saas-manager`, `/admin/bi`, `/dev-routes`, `/consolidation-plan` acessíveis por qualquer usuário logado | Usuário comum via painel de Admin e ferramentas internas | Protegidas por `AdminRoute`, como `/admin` |

## Recomendações priorizadas (decisão do Rodrigo)

### Prioridade 1: confiança e dados (crítico em produto de compliance)

1. **Parar de exibir números inventados.** Exemplo: `ExecutiveComplianceDashboard.tsx:113-125` mostra notas fixas de 78/82/85/88 para PEOTRAM/PEO-DP/MLC/SGSO quando não há dados. Num sistema de auditoria isso é um risco de credibilidade. Trocar por um estado vazio com um botão de ação.
2. **Mostrar erros como erros.** Hoje, quando a busca de dados falha, a tela diz "Nenhum registro", e o usuário acredita que não tem dados. Os componentes `UXStates.tsx` e `ErrorState.tsx` já existem, mas não são usados.
3. **Confirmação em português antes de excluir**, num diálogo único. Hoje ~25 exclusões são de um clique, por exemplo documentos e entradas do logbook PEO-DP.
4. O banner "Carregar Dados Demo" na home permite inserir dados fictícios na conta real do cliente. Restringir a contas de demonstração.

### Prioridade 2: navegação (a raiz do "embolado")

5. **Um menu por perfil.** Hoje tripulante, gestor e auditor veem os mesmos 55 itens (NOC/SOC, Trading, Swarm Ops…). A configuração já aceita `roles`, mas nenhum item a usa.
6. **Menu único em português, com ~35 itens e 7 áreas:**
   - **Início** (por perfil)
   - **Frota & Operações**
   - **Manutenção**
   - **Tripulação** (sai de "Workbench")
   - **SMS & Compliance** (12 auditorias, uma interface cada)
   - **Documentos & Relatórios**
   - **Administração** (só gestores)

   A IA deixa de ser um hub e vira um assistente único, disponível em todas as telas.
7. **Destaque correto no menu.** Hoje todos os itens de um hub acendem juntos, porque o `?tab=` é ignorado (`app-sidebar.tsx:161`).
8. **Redirecionar as telas duplicadas para o hub oficial**, começando por dashboards, chats de IA, documentos, checklists e RH/tripulação. Corrigir aliases enganosos: `/flight-tracker` abre a tela de clima, `/terms` e `/privacy` abrem a landing page, `/help` abre o roadmap.
9. **Alinhar o login com o sistema real.** O login anuncia "7 hubs, 75+ módulos" com contagens que não batem com o menu, e o tour de boas-vindas mostra outras 6 áreas.

### Prioridade 3: home e celular

10. **Home enxuta por perfil:** no máximo 6 indicadores e uma lista de "Pendências". Hoje são ~40 widgets e 5 faixas de status acima do título.
11. **Celular:**
    - a primeira tela hoje é só cabeçalho;
    - os botões flutuantes de IA e microfone cobrem o conteúdo (o microfone é do PEOTRAM e aparece em todas as telas);
    - 19 barras de abas forçam de 5 a 11 colunas;
    - dois itens aparecem ativos ao mesmo tempo na barra inferior.

### Prioridade 4: desempenho no mar (rede de satélite)

12. **Login de 3 MB para cerca de 0,6 MB:**
    - não carregar o fundo 3D (HDR de 1,5 MB e three.js de 254 KB) em conexões lentas ou com economia de dados;
    - logo de 307 KB para ~20 KB (WebP);
    - não pré-carregar as bibliotecas de PDF e gráficos (247 KB) no login;
    - remover o Sentry configurado com DSN de exemplo (81 KB que não monitoram nada).

### Prioridade 5: consistência visual e de idioma

13. **Português como padrão.** O app hoje cai para inglês e oferece 10 idiomas, 6 deles traduzidos pela metade. Traduzir primeiro o menu, os botões e as mensagens.
14. **Um único cabeçalho de página.** Hoje existem 43 estilos de `<h1>`, e telas dentro de hubs mostram título duplicado.
15. **Uma única função de cores de status** (hoje são 82 cópias). Unificar também os componentes de carregamento: ~14 variantes, das quais só 1 é usada.

## Próximos passos sugeridos

1. Fazer o merge desta branch na `main` depois de testar com login real: limpeza, login e as 4 correções acima.
2. Sprint "Confiança": itens 1 a 4.
3. Sprint "Navegação": itens 5 a 9. Maior impacto na sensação de sistema "embolado".
4. Sprints "Home & Mobile" e "Desempenho": itens 10 a 12.
