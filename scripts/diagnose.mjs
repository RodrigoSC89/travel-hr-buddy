#!/usr/bin/env node
/**
 * Nauti One — operational diagnostic (MB Nexus T09).
 *
 *   npm run diagnose -- app       environment, dependencies, type check
 *   npm run diagnose -- server    start Vite on a free local port and check the app HTML
 *   npm run diagnose -- browser   open the app in Chromium and report page errors
 *   npm run diagnose -- all       the three, in order
 *
 * Safe by design: local only (127.0.0.1; in browser mode every request to another
 * host, the app backend included, is aborted), read-only on the repository, never prints
 * secret values (only whether a variable is set), no calls to external services.
 * Exit codes: 0 ok · 1 check failed · 2 missing dependency (with the minimal action).
 * DIAG_SIMULATE_MISSING=<dep> simulates a missing dependency (counter-test Q09B).
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const require = createRequire(path.join(root, "package.json"));
const simulated = new Set((process.env.DIAG_SIMULATE_MISSING ?? "").split(",").filter(Boolean));
const results = [];

class MissingDependency extends Error {
  constructor(dep, action) {
    super(`Dependência ausente: ${dep}`);
    this.dep = dep;
    this.action = action;
  }
}

function record(mode, check, ok, detail) {
  results.push({ mode, check, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  [${mode}] ${check}${detail ? ` — ${detail}` : ""}`);
}

function need(dep, probe, action) {
  if (simulated.has(dep) || !probe()) throw new MissingDependency(dep, action);
}

const resolvable = (mod) => () => {
  try { require.resolve(mod); return true; } catch { return false; }
};

function envPresence(name) {
  if (process.env[name]) return "definida (ambiente)";
  for (const file of [".env.local", ".env"]) {
    const p = path.join(root, file);
    if (existsSync(p) && new RegExp(`^${name}=.+`, "m").test(readFileSync(p, "utf8"))) return `definida (${file})`;
  }
  return "ausente";
}

async function modeApp() {
  need("node>=18", () => Number(process.versions.node.split(".")[0]) >= 18, "Instale Node 18 ou superior (versão de referência em .nvmrc).");
  record("app", "Node", true, process.versions.node);
  need("node_modules", () => existsSync(path.join(root, "node_modules")), "Execute: npm ci");
  need("typescript", resolvable("typescript/package.json"), "Execute: npm ci");
  need("vite", resolvable("vite/package.json"), "Execute: npm ci");
  record("app", "Dependências instaladas", true);
  // Which backend would this build talk to? (host only; keys are never printed)
  const client = readFileSync(path.join(root, "src/integrations/supabase/client.ts"), "utf8");
  const host = /SUPABASE_URL\s*=\s*"https?:\/\/([^"/]+)/.exec(client)?.[1];
  const fromEnv = /import\.meta\.env\.VITE_SUPABASE_URL/.test(client);
  record("app", "Backend Supabase", !!host || fromEnv,
    fromEnv ? `por variável VITE_SUPABASE_URL (${envPresence("VITE_SUPABASE_URL")})`
      : `${host} fixo no código: execuções locais e testes usam este projeto (não há separação QA/produção)`);
  const tsc = spawnSync(process.execPath, [require.resolve("typescript/bin/tsc"), "-p", "tsconfig.app.json", "--noEmit"], { cwd: root, encoding: "utf8" });
  const errors = (tsc.stdout.match(/error TS\d+/g) ?? []).length;
  record("app", "Tipos (tsc -p tsconfig.app.json)", tsc.status === 0, tsc.status === 0 ? "0 erros" : `${errors} erro(s)`);
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
    srv.on("error", reject);
  });
}

async function withServer(fn) {
  need("vite", resolvable("vite/package.json"), "Execute: npm ci");
  const port = await freePort();
  const child = spawn(process.execPath, [path.join(path.dirname(require.resolve("vite/package.json")), "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: root, stdio: "ignore" });
  const url = `http://127.0.0.1:${port}/`;
  try {
    const started = Date.now();
    let html = null;
    while (Date.now() - started < 60000) {
      try { const r = await fetch(url); if (r.ok) { html = await r.text(); break; } } catch { /* not up yet */ }
      await new Promise((r) => setTimeout(r, 500));
    }
    return await fn(url, html, Date.now() - started);
  } finally {
    child.kill("SIGTERM");
  }
}

async function modeServer() {
  await withServer(async (url, html, ms) => {
    record("server", "Vite respondeu", html !== null, html ? `${url} em ${ms} ms` : "sem resposta em 60 s");
    if (html) record("server", "HTML da aplicação", /<div id="root">/.test(html), "elemento #root presente");
  });
}

async function modeBrowser() {
  need("playwright", resolvable("playwright/package.json") , "Execute: npm ci (Playwright) e, fora de ambientes com navegador pré-instalado, npx playwright install chromium");
  const { chromium } = require("playwright");
  const executablePath = process.env.PW_CHROMIUM_PATH || undefined;
  let browser;
  try {
    browser = await chromium.launch({ executablePath });
  } catch (e) {
    throw new MissingDependency("chromium", `Execute: npx playwright install chromium (ou defina PW_CHROMIUM_PATH). Detalhe: ${String(e.message).split("\n")[0]}`);
  }
  try {
    await withServer(async (url, html) => {
      if (!html) { record("browser", "Servidor para o navegador", false, "Vite não respondeu"); return; }
      const page = await browser.newPage();
      const pageErrors = [];
      const external = new Set();
      page.on("pageerror", (e) => pageErrors.push(String(e.message).split("\n")[0]));
      // Keep the diagnostic local: every request that leaves 127.0.0.1 is aborted
      // (the app's backend included) and only reported.
      await page.route("**/*", (route) => {
        const h = new URL(route.request().url()).host;
        if (h.startsWith("127.0.0.1")) return route.continue();
        external.add(h);
        return route.abort();
      });
      await page.goto(`${url}auth`, { waitUntil: "domcontentloaded" });
      const loginVisible = await page.locator('input[type="email"]').first().waitFor({ timeout: 30000 }).then(() => true, () => false);
      record("browser", "Tela de login renderizada", loginVisible);
      record("browser", "Erros de página (JS)", pageErrors.length === 0, pageErrors.length ? pageErrors.slice(0, 3).join(" | ") : "nenhum");
      record("browser", "Requisições externas bloqueadas", true, external.size ? [...external].join(", ") : "nenhuma");
    });
  } finally {
    await browser.close();
  }
}

const MODES = { app: modeApp, server: modeServer, browser: modeBrowser };

async function main() {
  const arg = process.argv[2] ?? "all";
  const modes = arg === "all" ? Object.keys(MODES) : [arg];
  if (!modes.every((m) => MODES[m])) {
    console.error(`Modo desconhecido: ${arg}. Use: app | server | browser | all`);
    process.exit(1);
  }
  for (const m of modes) {
    try {
      await MODES[m]();
    } catch (e) {
      if (e instanceof MissingDependency) {
        console.error(`MISSING [${m}] ${e.message}\nAção mínima: ${e.action}`);
        process.exit(2);
      }
      record(m, "Execução do modo", false, e instanceof Error ? e.message : String(e));
    }
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\nResumo: ${results.length - failed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
}

main();
