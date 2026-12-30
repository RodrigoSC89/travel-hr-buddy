import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import viteCompression from "vite-plugin-compression";

// Fix for multiple React instances and ESM compatibility
export default defineConfig(({ mode }) => ({
  base: "/",
  server: {
    host: true,
    port: 8080,
    strictPort: true,
    hmr: { overlay: false },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    // Gzip compression for production builds
    mode === "production" && viteCompression({
      algorithm: "gzip",
      ext: ".gz",
      threshold: 1024,
      deleteOriginFile: false,
    }),
    // Brotli compression for production builds
    mode === "production" && viteCompression({
      algorithm: "brotliCompress",
      ext: ".br",
      threshold: 1024,
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // Force single React instance - CRITICAL for hooks to work
      "react": path.resolve(__dirname, "node_modules/react"),
      "react-dom": path.resolve(__dirname, "node_modules/react-dom"),
      "react-dom/client": path.resolve(__dirname, "node_modules/react-dom/client"),
      "react/jsx-runtime": path.resolve(__dirname, "node_modules/react/jsx-runtime"),
      "react/jsx-dev-runtime": path.resolve(__dirname, "node_modules/react/jsx-dev-runtime"),
      "react-is": path.resolve(__dirname, "node_modules/react-is"),
      // Force lodash to use ESM version
      "lodash": path.resolve(__dirname, "node_modules/lodash-es"),
    },
    dedupe: [
      "react",
      "react-dom",
      "react-dom/client",
      "react-is",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
      "@radix-ui/react-dialog",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-popover",
      "@radix-ui/react-tooltip",
      "@radix-ui/react-slot",
      "@radix-ui/react-primitive",
      "lodash-es",
      "framer-motion",
    ],
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    minify: "esbuild",
    target: "es2020",
    chunkSizeWarningLimit: 500,
    reportCompressedSize: true,
    assetsInlineLimit: 4096, // Inline small assets < 4KB
    rollupOptions: {
      output: {
        // PATCH v26: Advanced chunk splitting for optimal bundle size
        manualChunks(id) {
          // Build-runtime helpers (dynamic-import preload, CommonJS interop) get their own
          // tiny chunk. Left alone, Rollup places them inside whichever vendor chunk uses
          // them first, and the entry then statically imports that whole chunk: the preload
          // helper landed in pdf-vendor and the CJS helper in charts-vendor, so ~870 KB of
          // jsPDF and Recharts loaded on every first visit.
          if (id.includes('vite/preload-helper') || id.includes('commonjsHelpers')) {
            return 'runtime-helpers';
          }
          // Core React - cached indefinitely
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
            return 'react-vendor';
          }
          // Query & State management
          if (id.includes('@tanstack/react-query')) return 'query-vendor';
          // Supabase client
          if (id.includes('@supabase/')) return 'supabase-vendor';
          // UI Components - shared across app
          if (id.includes('@radix-ui/')) return 'ui-vendor';
          // Animation
          if (id.includes('framer-motion')) return 'animation-vendor';
          // Small runtime helpers that both the app shell and the heavy chunks depend on.
          // Left unassigned, Rollup places them inside three-vendor/charts-vendor, and then
          // every page has to download those chunks just to get these few KB.
          if (/node_modules\/(use-sync-external-store|zustand|scheduler|react-is|prop-types|@babel\/runtime|eventemitter3|tiny-invariant)\//.test(id)) {
            return 'shared-vendor';
          }
          // Tiny class-name helpers used by every component: keep them out of the charts
          // chunk (recharts also depends on clsx), or every page would load recharts.
          if (/node_modules\/(clsx|tailwind-merge|class-variance-authority)\//.test(id)) return 'ui-vendor';
          // Light shadcn primitives (only Radix + cn, no other imports). Left alone, Rollup
          // emitted each one as its own ~1-5 KB chunk and the home page fetched 13 of them
          // separately; on high-latency satellite links every extra request costs a round trip.
          if (/\/src\/components\/ui\/(card|label|select|popover|separator|scroll-area|sheet|textarea|progress|avatar|alert|checkbox|collapsible)\.tsx$/.test(id)) {
            return 'ui-primitives';
          }
          // Charts - separate chunk, loaded on dashboard routes
          if (id.includes('recharts')) return 'charts-vendor';
          // PDF generation - lazy loaded on export actions (~600KB)
          if (id.includes('jspdf') || id.includes('jspdf-autotable')) return 'pdf-vendor';
          // Excel - lazy loaded on export actions (~400KB)
          if (id.includes('/xlsx')) return 'xlsx-vendor';
          // 3D rendering - lazy loaded (~500KB+)
          // Only the 3D libraries: a bare 'three' match also caught src/components/three,
          // which pulled cn(), Card and Badge into this chunk and made every page (the
          // login page included) download ~250 KB gzip of three.js.
          if (/node_modules\/(three|@react-three|troika-three|three-)/.test(id)) return 'three-vendor';
          // Date utilities
          if (id.includes('date-fns')) return 'date-vendor';
          // Form handling
          if (id.includes('react-hook-form') || id.includes('@hookform') || id.includes('/zod')) {
            return 'form-vendor';
          }
          // Maps
          if (id.includes('mapbox-gl')) return 'mapbox-vendor';
          // Router
          if (id.includes('react-router')) return 'router-vendor';
          // Tesseract OCR - lazy loaded on OCR actions (~500KB)
          if (id.includes('tesseract.js')) return 'tesseract-vendor';
          // Sentry monitoring
          if (id.includes('@sentry')) return 'sentry-vendor';
          // ONNX runtime
          if (id.includes('onnx')) return 'onnx-vendor';
          // Lucide icons
          if (id.includes('lucide-react')) return 'icons-vendor';
          // Firebase
          if (id.includes('firebase')) return 'firebase-vendor';
          // OpenAI
          if (id.includes('openai')) return 'openai-vendor';
          // TipTap editor
          if (id.includes('@tiptap') || id.includes('prosemirror') || id.includes('yjs')) return 'editor-vendor';
          // MQTT
          if (id.includes('mqtt')) return 'mqtt-vendor';
        },
        // Ensure consistent chunk naming for caching
        chunkFileNames: (chunkInfo) => {
          const facadeModuleId = chunkInfo.facadeModuleId;
          if (facadeModuleId && facadeModuleId.includes('node_modules')) {
            return 'assets/vendor/[name]-[hash].js';
          }
          return 'assets/[name]-[hash].js';
        },
      },
    },
  },
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-dom/client",
      "react-is",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
      "@radix-ui/react-dialog",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-popover",
      "@radix-ui/react-tooltip",
      "lodash-es",
      "react-smooth",
    ],
    exclude: [
      "onnxruntime-web",
      "three",
      "mapbox-gl",
      "tesseract.js",
      "jspdf",
      "jspdf-autotable",
      "xlsx",
      "firebase",
    ],
    esbuildOptions: {
      target: "esnext",
    },
    // Don't force re-optimization on every restart (causes server crashes on large projects)
    // force: mode === "development",
  },
  esbuild: {
    target: "esnext",
    legalComments: "none",
    // Drop debugger in production, tree-shake console.log/debug/info (keep warn/error)
    drop: mode === "production" ? ["debugger"] : [],
    pure: mode === "production" ? ["console.log", "console.debug", "console.info"] : [],
  },
}));