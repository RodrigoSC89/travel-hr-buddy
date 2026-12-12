/**
 * Resolve which navigation entry is the active one.
 *
 * Several menu entries share a pathname and differ only by `?tab=` / `?section=`
 * (e.g. /ops?tab=fleet and /ops?tab=voyage). Comparing only the pathname made
 * the whole hub light up at once. This picks a single best match:
 *  1. entries whose base path matches and whose query params all match the URL
 *     (more matched params wins);
 *  2. an entry with the same base path and no query params;
 *  3. otherwise the first entry with the same base path (hub landing).
 */
export interface NavLocation {
  pathname: string;
  search: string;
}

function splitPath(path: string): { base: string; params: URLSearchParams } {
  const [base, query = ""] = path.split("?");
  return { base: normalize(base), params: new URLSearchParams(query) };
}

function normalize(p: string): string {
  if (!p) return "/";
  return p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p;
}

function baseMatches(base: string, pathname: string): boolean {
  const current = normalize(pathname);
  return current === base || current.startsWith(base + "/");
}

export function resolveActiveNavPath(
  paths: readonly string[],
  location: NavLocation,
  aliases: Record<string, string> = {},
): string | null {
  const pathname = aliases[normalize(location.pathname)] ?? location.pathname;
  const current = new URLSearchParams(location.search);
  let best: string | null = null;
  let bestScore = -1;
  let firstSameBase: string | null = null;

  for (const path of paths) {
    const { base, params } = splitPath(path);
    if (!baseMatches(base, pathname)) continue;
    if (firstSameBase === null) firstSameBase = path;
    // exact pathname beats a prefix match
    const exact = normalize(pathname) === base ? 1 : 0;
    const keys = Array.from(params.keys());
    let score: number;
    if (keys.length === 0) {
      score = 5 + exact;
    } else if (keys.every((k) => current.get(k) === params.get(k))) {
      score = 10 + keys.length + exact;
    } else {
      continue;
    }
    if (score > bestScore) {
      bestScore = score;
      best = path;
    }
  }
  return best ?? firstSameBase;
}
