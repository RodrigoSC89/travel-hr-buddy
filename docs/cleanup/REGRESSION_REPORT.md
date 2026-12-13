# Relatório de regressão

Comparação feita nas mesmas condições: Node 22, mesmo contêiner. A baseline é `0eb3034` e a candidata é `83ad7d5`, mais os documentos.

## Por lote

| Lote | tsc (erros / novos) | build | vitest (aprov./total) | Conjunto de testes |
|---|---|---|---|---|
| Baseline | 7 / – | OK | 2323 / 2331 | – |
| 3 (243 arquivos) | 7 / 0 | OK | 2323 / 2331 | = |
| 5 (191 arquivos) | 7 / 0 | OK | 2323 / 2331 | = |
| 3b, 1ª tentativa (122) | 3 / 0 | OK | 2315 / **2323** | **8 testes sumiram → regressão** |
| 3b, corrigido (118) | – | – | 30/30 em production-hooks | 4 hooks restaurados |
| 3c (58, cumulativo) | 3 / 0 | OK | 2323 / 2331 | idêntico nome a nome |
| 6 (14 dependências, `npm ci` limpo) | 3 / 0 | OK | 2323 / 2331 | idêntico |

ESLint final: 444 erros e 5.626 avisos (baseline: 537 e 6.980), com **0 problemas novos**, comparando arquivo, regra e mensagem.

## Regressão encontrada e corrigida
`src/tests/production-hooks.test.ts` lê 11 hooks "críticos" pelo nome do arquivo, via `fs`. Quatro deles (`useVesselTrackingData`, `useFleetMonitorData`, `useCommunicationData`, `useAgentOrchestratorData`) não têm importador e tinham sido removidos, o que fez os testes sumirem silenciosamente (o teste usa `continue` quando o arquivo não existe). Os 4 arquivos foram restaurados antes do commit do lote 3b. Em seguida, todos os 610 arquivos removidos foram verificados por nome com extensão em todo o repositório: nenhum outro caso.

## Navegador real (Chromium + Playwright)
- Foram visitadas as 463 rotas estáticas sem login, na versão original (porta 4601) e na limpa (porta 4602).
- Em ambas, 451 rotas redirecionam para `/auth`. Os erros de console são os mesmos: DSN do Sentry inválido e, sem acesso ao CDN, o erro da cena 3D descrito abaixo.
- 3 rotas diferiram na primeira passada. Cada uma foi repetida 5 vezes em cada versão, com resultado idêntico, o que caracteriza oscilação de tempo.
- O screenshot de `/auth` é **idêntico pixel a pixel** entre as versões (`evidence/auth-before.png` e `evidence/auth-after.png`).

## Não executado (não contabilizado como aprovado)
- Jornadas autenticadas por persona, E2E Playwright do repositório, RLS, IA com modelo real, offline e sync, relatórios: exigem o backend Supabase (`vnbptmixvwropvanyhdb.supabase.co`), cujo acesso é bloqueado pela rede desta sessão, e contas de teste.
- Mitigação: `tsc` e `vite build` garantem que todos os imports, inclusive os lazy, resolvem. Todo arquivo removido é inalcançável no grafo a partir do app, dos testes, do e2e, de `supabase/` e de `scripts/`.

## Achado preexistente (fora do escopo; não corrigido)
**A tela de login quebra sem acesso a `raw.githack.com`.** `src/components/3d/OceanScene.tsx:144` (e `three/VesselDigitalTwin.tsx:246`) usa `<Environment preset="night" />` do drei, que baixa `dikhololo_night_1k.hdr` desse CDN de terceiros. Se o download falha, o `LazyLoadErrorBoundary` derruba a página `/auth` inteira ("Erro Inesperado"). Isso é crítico para redes de bordo, satélite ou firewall corporativo. Correção sugerida (missão separada): hospedar o HDR em `public/` ou remover o preset, e isolar a cena 3D num error boundary próprio que, em caso de falha, mostre só o fundo.
