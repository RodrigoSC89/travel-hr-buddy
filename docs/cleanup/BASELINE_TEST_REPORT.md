# Baseline (antes da limpeza)

- Repositório: RodrigoSC89/travel-hr-buddy, `main` @ `0eb3034`. A árvore é idêntica ao último commit do Lovable (`7c1572e`); o diff está vazio.
- Projeto Lovable: `ead06aad-…` ("travel Buddy" / Nauti One). Supabase Lovable Cloud `vnbptmixvwropvanyhdb`, sem nenhuma alteração.
- Ambiente: Node 22, `npm ci`.

| Verificação | Resultado |
|---|---|
| `vite build` | APROVADO (56,7 s) |
| `tsc --noEmit -p tsconfig.app.json` | 7 erros preexistentes, todos em `src/ai/multimodal/intentEngine.ts` (tipos SpeechRecognition) |
| `eslint .` | 537 erros e 6.980 avisos preexistentes |
| `vitest run` | 2.331 testes: 2.323 aprovados, 3 reprovados e 5 ignorados |
| Reprovados (preexistentes) | `tests/performance/bundle-limits.test.ts`: chunk > 400 KB, CSS > 40 KB gzip, assets > 2,5 MB |
| E2E Playwright (`e2e/`) | NÃO EXECUTADO: exige backend Supabase e credenciais, e o host Supabase está bloqueado nesta sessão |
| RLS/segurança de banco, IA com modelo real, offline/sync | NÃO EXECUTADOS: exigem backend. Nenhum arquivo de banco, migration ou edge function foi alterado |
| Smoke em navegador (Chromium): 463 rotas estáticas, sem login | Executado em ambas as versões; ver REGRESSION_REPORT.md |

Os testes não executados não contam como aprovados.
