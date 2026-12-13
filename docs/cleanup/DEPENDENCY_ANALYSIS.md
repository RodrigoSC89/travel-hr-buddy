# Análise de dependências — limpeza de código morto

Ferramenta: Knip 5, executado a partir de uma pasta temporária, sem instalar nada no projeto. Cada candidato foi verificado por busca do nome do pacote em todo o repositório, exceto `package.json`, lockfile e `.md`: código, `vite.config.ts`, `tailwind.config`, `capacitor.config.ts`, `scripts/`, `.github/workflows`, `e2e/`, `supabase/functions` e `public/`.

## Removidas (14) — commit 83ad7d5

| Pacote | Tipo | Evidência |
|---|---|---|
| @tensorflow/tfjs, @tensorflow-models/coco-ssd | prod | 0 referências |
| @supabase/ssr | prod | 0 referências (o app usa @supabase/supabase-js) |
| react-window + @types/react-window | prod | 0 referências |
| react-intersection-observer | prod | 0 referências |
| tus-js-client | prod | 0 referências |
| @axe-core/react | prod | 0 referências (os testes de acessibilidade usam axe-core, que foi mantido) |
| @testing-library/user-event | prod | 0 referências |
| @sentry/vite-plugin | prod | não está em vite.config.ts nem no CI |
| @tailwindcss/typography | dev | não está registrado no tailwind.config |
| vite-plugin-html, vite-plugin-pwa, workbox-window | dev | não estão em vite.config.ts; o PWA usa service workers próprios em public/ |

O lockfile foi atualizado com `npm uninstall`: 301 entradas removidas, nenhuma adicionada e nenhuma versão alterada. `npm ci` limpo passou.

## Preservadas (31)

| Pacote(s) | Motivo |
|---|---|
| @capacitor/android, ios, app, haptics, camera | Build nativo (Capacitor `cap sync`); o uso não aparece no bundle web |
| @radix-ui/* (aspect-ratio, context-menu, hover-card, menubar, navigation-menu, toggle, toggle-group), embla-carousel-react, input-otp, react-resizable-panels, next-themes, vaul | Usados pelo kit `src/components/ui` (shadcn), que é preservado porque o agente do Lovable o utiliza |
| @types/qrcode, @types/qrcode.react, @types/react-signature-canvas, @types/nodemailer | Tipos globais (`typeRoots`); qrcode é usado |
| dexie, posthog-js, lodash-es, react-error-boundary, qrcode | Referenciados em código, configs ou testes |
| firebase, mqtt | Citados em env, workflows e no service worker `firebase-messaging-sw.js` |
| ai, next, axe-core | Nome genérico ou uso em e2e/testes; a busca textual é inconclusiva |

Nenhuma atualização de versão foi feita.
