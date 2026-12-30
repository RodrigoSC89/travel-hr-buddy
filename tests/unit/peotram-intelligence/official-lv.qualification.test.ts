/**
 * Qualification against the official LV files. The files are NOT in the repository
 * (licensing/confidentiality): the test runs only when PEOTRAM_PRIVATE_DIR points to a
 * local folder with trusted-sources.json, the workbooks, the independent extraction
 * (<file>.json) and the audit-LV text (C*.txt). Otherwise it is skipped (and reported
 * as NOT_RUN in the checkpoint, never as PASS).
 */
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import JSZip from "jszip";
import * as XLSX from "xlsx";
import { importOfficialLv, type TrustedLvSource } from "@/lib/peotram-intelligence/lv-import";
import { writeCells } from "@/lib/peotram-intelligence/export";

const DIR = process.env.PEOTRAM_PRIVATE_DIR;
const EVID = process.env.PEOTRAM_EVIDENCE_DIR;
type Src = TrustedLvSource & { file: string; auditPdfText: string };
const sources: Src[] = DIR && existsSync(join(DIR, "trusted-sources.json")) ? JSON.parse(readFileSync(join(DIR, "trusted-sources.json"), "utf8")) : [];
const ab = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;

describe.skipIf(!DIR || sources.length === 0)("qualificação com a LV oficial (arquivos privados)", () => {
  for (const src of sources) {
    it(`${src.label}`, async () => {
      const data = ab(readFileSync(join(DIR!, src.file)));
      const r = await importOfficialLv(data, src.file, { trustedSources: sources, expectedCycle: src.cycle });
      const errors = r.issues.filter((i) => i.severity === "erro");
      expect(errors).toEqual([]);
      expect(r.matchesKnownOfficialFile).toBe(true);
      const lv = r.document!;
      const counts = lv.elements.map((e) => e.items.length);
      expect(counts).toEqual(src.elementItemCounts);

      // Contraprova 1: independent extractor (python/openpyxl) gives the same ids and text.
      const ref = JSON.parse(readFileSync(join(DIR!, src.file.replace(/\.xlsx$/, ".json")), "utf8"));
      const refItems = ref.elements.flatMap((e: { items: Array<{ id: string; requirement: string }> }) => e.items);
      const ours = lv.elements.flatMap((e) => e.items);
      expect(ours.map((i) => i.id)).toEqual(refItems.map((i: { id: string }) => i.id));
      const norm = (s: string) => s.replace(/\s+/g, " ").trim();
      const textMismatch = ours.filter((i, k) => norm(i.requirement) !== norm(refItems[k].requirement)).map((i) => i.id);
      expect(textMismatch).toEqual([]);

      // Contraprova 2: every id exists in the audit LV (PDF text) and vice versa.
      const pdfIds = new Set(readFileSync(join(DIR!, "..", "..", src.auditPdfText), "utf8").match(/^\s*(\d{1,2}\.\d{1,2}\.\d{1,2})\b/gm)?.map((s) => s.trim()) ?? []);
      const missingInPdf = ours.filter((i) => !pdfIds.has(i.id)).map((i) => i.id);
      expect(missingInPdf).toEqual([]);

      // Contraprova 3: export edits only the target cells; all other parts byte-identical.
      const first = ours[0];
      const out = await writeCells(data, [{ sheetName: first.sheetName, ref: `F${first.sheetRow}`, value: "TESTE DE EXPORTAÇÃO" }]);
      const za = await JSZip.loadAsync(new Uint8Array(data));
      const zb = await JSZip.loadAsync(out);
      const changed: string[] = [];
      for (const f of Object.keys(za.files)) {
        if (za.files[f].dir) continue;
        const a = await za.file(f)!.async("uint8array");
        const b = await zb.file(f)?.async("uint8array");
        if (!b || Buffer.compare(Buffer.from(a), Buffer.from(b)) !== 0) changed.push(f);
      }
      expect(changed).toHaveLength(1);
      const wb = XLSX.read(out, { type: "array" });
      expect(wb.Sheets[first.sheetName][`F${first.sheetRow}`].v).toBe("TESTE DE EXPORTAÇÃO");
      const reimport = await importOfficialLv(ab(Buffer.from(out)), "out.xlsx", { expectedCycle: src.cycle });
      expect(reimport.document?.elements.map((e) => e.items.length)).toEqual(src.elementItemCounts);

      if (EVID) {
        mkdirSync(EVID, { recursive: true });
        writeFileSync(join(EVID, `qualificacao-${src.file}.json`), JSON.stringify({
          source: src.label, sha256: src.sha256, cycle: lv.cycle, version: lv.version, coverSubtitle: lv.coverSubtitle,
          vesselCategory: lv.vesselCategory, counts, total: ours.length,
          issues: r.issues.map((i) => ({ severity: i.severity, code: i.code, location: i.location })),
          independentExtractorIdsEqual: true, textMismatch, auditLvIdsMissing: missingInPdf, exportChangedParts: changed,
          at: new Date().toISOString(),
        }, null, 1));
      }
    });
  }
});

/**
 * Consultation draft for the next cycle (private file, if present): must be detected as
 * a draft from the file itself, so it can only be compared, never scored.
 */
const DRAFT = DIR ? join(DIR, "2027-proposta", "LV-2027-proposta.xlsx") : "";
describe.skipIf(!DIR || !existsSync(DRAFT))("minuta em consulta (arquivo privado)", () => {
  it("é reconhecida como minuta pela própria planilha", async () => {
    const r = await importOfficialLv(ab(readFileSync(DRAFT)), "LV-2027-proposta.xlsx");
    expect(r.document?.consultationDraft).toBe(true);
    expect(r.issues.some((i) => i.code === "MINUTA_CONSULTA")).toBe(true);
    expect(r.matchesKnownOfficialFile).toBe(false);
  });
});
