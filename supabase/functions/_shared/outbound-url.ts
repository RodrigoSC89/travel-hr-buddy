/**
 * Validation of outbound URLs (webhooks, integrations) before an edge function calls them.
 *
 * Pure function, no network: only https, no credentials in the URL, default port, no IP
 * literals, no local or internal host names, and the host must be on the configured list
 * of permitted destinations. An empty list permits nothing.
 *
 * List entries: "hooks.slack.com" matches that host exactly; ".example.com" matches any
 * sub-domain of example.com (not example.com itself).
 */

export type OutboundUrlResult =
  | { ok: true; url: URL }
  | { ok: false; reason: string };

const LOCAL_SUFFIXES = [".local", ".localhost", ".internal", ".lan", ".home", ".corp", ".intranet"];

function isIpLiteral(hostname: string): boolean {
  const h = hostname.replace(/^\[|\]$/g, "");
  if (h.includes(":")) return true; // IPv6
  if (/^\d+(\.\d+){0,3}$/.test(h)) return true; // dotted or integer IPv4
  if (/^0x[0-9a-f]+(\.|$)/i.test(h)) return true; // hex IPv4 forms
  return false;
}

export function hostMatches(hostname: string, entry: string): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, "");
  const e = entry.trim().toLowerCase().replace(/\.$/, "");
  if (!e) return false;
  if (e.startsWith(".")) return h.endsWith(e) && h.length > e.length;
  return h === e;
}

export function validateOutboundUrl(raw: unknown, allowedHosts: readonly string[]): OutboundUrlResult {
  if (typeof raw !== "string" || raw.trim() === "") return { ok: false, reason: "missing_url" };
  if (raw.length > 2048) return { ok: false, reason: "url_too_long" };

  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, reason: "invalid_url" };
  }

  if (url.protocol !== "https:") return { ok: false, reason: "https_required" };
  if (url.username || url.password) return { ok: false, reason: "credentials_not_allowed" };
  if (url.port && url.port !== "443") return { ok: false, reason: "port_not_allowed" };

  const hostname = url.hostname.toLowerCase();
  if (!hostname) return { ok: false, reason: "invalid_host" };
  if (isIpLiteral(hostname)) return { ok: false, reason: "ip_literal_not_allowed" };
  if (hostname === "localhost" || !hostname.includes(".")) return { ok: false, reason: "local_host_not_allowed" };
  if (LOCAL_SUFFIXES.some((s) => hostname.endsWith(s))) return { ok: false, reason: "local_host_not_allowed" };

  if (!allowedHosts.some((entry) => hostMatches(hostname, entry))) {
    return { ok: false, reason: "host_not_permitted" };
  }
  return { ok: true, url };
}
