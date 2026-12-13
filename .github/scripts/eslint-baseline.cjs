#!/usr/bin/env node
/**
 * Catraca ("ratchet") de ESLint: impede NOVOS erros sem exigir zerar o passivo.
 *
 * Uso:
 *   node .github/scripts/eslint-baseline.cjs generate <eslint-report.json> <baseline.json>
 *   node .github/scripts/eslint-baseline.cjs compare  <eslint-report.json> <baseline.json>
 *
 * O relatório vem de `npx eslint . -f json -o eslint-report.json`.
 * Só conta mensagens de severidade 2 (erro). Chave = arquivo relativo + regra.
 * `compare` falha (exit 1) se algum par (arquivo, regra) tiver MAIS erros que o
 * baseline, inclusive arquivos novos. Reduções são aceitas e listadas, para que
 * o baseline seja regenerado e a catraca aperte.
 */
"use strict";
const fs = require("fs");
const path = require("path");

const [, , mode, reportPath, baselinePath] = process.argv;
if (!["generate", "compare"].includes(mode) || !reportPath || !baselinePath) {
  console.error("uso: eslint-baseline.cjs <generate|compare> <eslint-report.json> <baseline.json>");
  process.exit(2);
}

function load(file) {
  const raw = fs.readFileSync(file, "utf8");
  return JSON.parse(raw);
}

function countErrors(report) {
  if (!Array.isArray(report) || report.length === 0) {
    console.error("::error::Relatório do ESLint vazio ou inválido (nenhum arquivo analisado).");
    process.exit(2);
  }
  const counts = {};
  let total = 0;
  for (const file of report) {
    const rel = path.relative(process.cwd(), file.filePath).split(path.sep).join("/");
    for (const msg of file.messages || []) {
      if (msg.severity !== 2) continue;
      const rule = msg.ruleId || (msg.fatal ? "fatal-parse-error" : "unknown");
      counts[rel] = counts[rel] || {};
      counts[rel][rule] = (counts[rel][rule] || 0) + 1;
      total += 1;
    }
  }
  return { counts, total, files: report.length };
}

const current = countErrors(load(reportPath));

if (mode === "generate") {
  const sorted = {};
  for (const f of Object.keys(current.counts).sort()) {
    sorted[f] = {};
    for (const r of Object.keys(current.counts[f]).sort()) sorted[f][r] = current.counts[f][r];
  }
  const out = { generatedAt: new Date().toISOString(), totalErrors: current.total, errors: sorted };
  fs.writeFileSync(baselinePath, JSON.stringify(out, null, 2) + "\n");
  console.log(`Baseline gravado: ${current.total} erros em ${Object.keys(sorted).length} arquivos (${current.files} analisados).`);
  process.exit(0);
}

const baseline = load(baselinePath).errors || {};
const regressions = [];
let improved = 0;
for (const [file, rules] of Object.entries(current.counts)) {
  for (const [rule, n] of Object.entries(rules)) {
    const allowed = (baseline[file] && baseline[file][rule]) || 0;
    if (n > allowed) regressions.push({ file, rule, n, allowed });
  }
}
for (const [file, rules] of Object.entries(baseline)) {
  for (const [rule, n] of Object.entries(rules)) {
    const now = (current.counts[file] && current.counts[file][rule]) || 0;
    if (now < n) improved += n - now;
  }
}

const baselineTotal = Object.values(baseline).reduce(
  (acc, rules) => acc + Object.values(rules).reduce((a, b) => a + b, 0),
  0,
);
console.log(`ESLint: ${current.total} erros atuais | baseline: ${baselineTotal} | arquivos analisados: ${current.files}`);
if (improved > 0) {
  console.log(`${improved} erro(s) do baseline foram corrigidos. Regenere o baseline para travar o ganho.`);
}
if (regressions.length > 0) {
  console.log(`\n${regressions.length} regressão(ões) — erros NOVOS em relação ao baseline:`);
  for (const r of regressions) {
    console.log(`::error file=${r.file}::${r.rule}: ${r.n} erro(s), baseline permite ${r.allowed}`);
  }
  process.exit(1);
}
console.log("Nenhum erro novo de ESLint em relação ao baseline.");
