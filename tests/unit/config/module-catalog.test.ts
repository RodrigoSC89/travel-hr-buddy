/**
 * Module catalog integrity: every catalog entry must point to a real,
 * non-redirect route declared in src/routes/AppRoutes.tsx.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { MODULE_CATALOG, CATALOG_AREAS } from '@/config/module-catalog';

const appRoutesSource = fs.readFileSync(
  path.resolve(__dirname, '../../../src/routes/AppRoutes.tsx'),
  'utf8',
);

/** Route paths whose element is a real page (not a <Navigate> redirect). */
const pageRoutePaths = new Set<string>();
/** Every declared route path, redirects included. */
const allRoutePaths = new Set<string>();
for (const line of appRoutesSource.split('\n')) {
  const match = line.match(/path="([^"]+)"/);
  if (!match) continue;
  allRoutePaths.add(match[1]);
  if (!/<Navigate\s/.test(line)) pageRoutePaths.add(match[1]);
}

const basePath = (url: string) => url.split('?')[0].split('#')[0];

describe('module catalog', () => {
  it('reads the route table', () => {
    expect(pageRoutePaths.size).toBeGreaterThan(100);
  });

  it('has unique ids', () => {
    const ids = MODULE_CATALOG.map((e) => e.id);
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(dupes).toEqual([]);
  });

  it('has unique main paths', () => {
    const paths = MODULE_CATALOG.map((e) => e.path);
    const dupes = paths.filter((p, i) => paths.indexOf(p) !== i);
    expect(dupes).toEqual([]);
  });

  it('every entry has a Portuguese title, description and keywords', () => {
    for (const entry of MODULE_CATALOG) {
      expect(entry.title.trim(), entry.id).not.toBe('');
      expect(entry.description.trim(), entry.id).not.toBe('');
      expect(entry.keywords.length, entry.id).toBeGreaterThan(0);
    }
  });

  it('every path points to an existing non-redirect route', () => {
    const missing = MODULE_CATALOG
      .filter((e) => !pageRoutePaths.has(basePath(e.path)))
      .map((e) => `${e.id}: ${e.path}`);
    expect(missing).toEqual([]);
  });

  it('every alias points to an existing non-redirect route', () => {
    const missing = MODULE_CATALOG.flatMap((e) =>
      (e.aliases ?? [])
        .filter((a) => !pageRoutePaths.has(basePath(a)) && !pageRoutePaths.has(`${basePath(a).split('/').slice(0, 2).join('/')}/*`))
        .map((a) => `${e.id}: ${a}`),
    );
    expect(missing).toEqual([]);
  });

  it('every area is declared in CATALOG_AREAS', () => {
    const areaIds = new Set(CATALOG_AREAS.map((a) => a.id));
    for (const entry of MODULE_CATALOG) {
      expect(areaIds.has(entry.area), `${entry.id}: ${entry.area}`).toBe(true);
    }
    expect(areaIds.size).toBe(CATALOG_AREAS.length);
  });

  it('every area has at least one entry', () => {
    for (const area of CATALOG_AREAS) {
      expect(MODULE_CATALOG.some((e) => e.area === area.id), area.id).toBe(true);
    }
  });

  it('adminOnly entries match AdminRoute-wrapped routes', () => {
    for (const entry of MODULE_CATALOG) {
      const line = appRoutesSource
        .split('\n')
        .find((l) => l.includes(`path="${basePath(entry.path)}"`));
      const wrapped = !!line && line.includes('AdminRoute');
      expect(!!entry.adminOnly, entry.id).toBe(wrapped);
    }
  });

  it('declares no redirect-only path', () => {
    const redirects = MODULE_CATALOG.filter(
      (e) => allRoutePaths.has(basePath(e.path)) && !pageRoutePaths.has(basePath(e.path)),
    );
    expect(redirects).toEqual([]);
  });
});
