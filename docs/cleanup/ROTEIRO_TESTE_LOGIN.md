# Roteiro de teste com login (antes do merge na `main`)

Tempo estimado: 20 a 30 minutos. É necessário porque o ambiente de análise não tinha acesso ao Supabase nem a contas de teste.

## Preparação

```bash
git fetch origin claude/dead-code-cleanup
git checkout claude/dead-code-cleanup
npm ci
npm run dev        # abre em http://localhost:8080 (ou a porta indicada)
```

Use uma conta de teste de cada perfil, se existir: administrador, gestor e tripulante.

## Checklist

| # | Ação | Esperado | OK? |
|---|---|---|---|
| 1 | Abrir `/auth` | Formulário de login com o fundo 3D do oceano | |
| 2 | Entrar com e-mail e senha | Vai para a Central de Comando (`/command`) sem erro | |
| 3 | Navegar pelos 7 grupos do menu lateral (Command, Ops, Maintenance, AI, Tracking, Compliance, Workbench), abrindo 2 ou 3 itens de cada | Todas as telas abrem; nenhuma mostra "Erro Inesperado" | |
| 4 | Pressionar Ctrl+K | Abre **uma** busca, em português; buscar "frota" e abrir o resultado | |
| 5 | Salvar algo (ex.: editar um documento ou checklist) | Aparece a notificação de sucesso (antes ficava invisível) | |
| 6 | Abrir o Assistente de IA (botão flutuante) e fazer uma pergunta | Resposta normal | |
| 7 | Gerar um PDF ou relatório em Documentos | Download funciona | |
| 8 | Com usuário **não** administrador, abrir `/saas-manager` e `/admin` | "Acesso Negado" nas duas | |
| 9 | Com administrador, abrir `/saas-manager` e `/admin` | Painel de Admin abre normalmente | |
| 10 | No celular (ou DevTools em modo celular), repetir os passos 2 e 3 | Telas abrem; barra inferior funciona | |
| 11 | Sair e entrar de novo | Funciona | |

## Se algo falhar

- Anote a tela e o passo e me envie (um print ajuda).
- Para identificar se a falha veio da limpeza, compare com a `main`: `git checkout main && npm ci && npm run dev`.
- Para restaurar um arquivo específico, use o comando indicado em `REMOVAL_LOG.csv`.

## Se tudo passar

Faça o merge da branch na `main`. A `main` sincroniza com o Lovable.
