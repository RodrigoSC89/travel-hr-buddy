/**
 * Request policy helpers shared by edge functions that send messages or call out.
 *
 * Pure functions only (no Deno, no network, no imports) so they can be unit-tested with
 * vitest and reused by every function. The Deno-side wrapper is `_shared/caller.ts`.
 */

/** Value of a `Bearer <token>` Authorization header, or null. */
export function bearerToken(authHeader: string | null | undefined): string | null {
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const token = match?.[1]?.trim();
  return token ? token : null;
}

/** Constant-time string comparison (length is not secret). */
export function timingSafeEqual(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export type CallerClass =
  | { kind: "internal" }
  | { kind: "user"; token: string }
  | { kind: "anonymous" };

/**
 * Classify the caller from its Authorization header.
 * - "internal": the bearer is the service-role key (other functions, scheduled jobs).
 * - "user": any other bearer; it still has to be verified against Auth by the caller.
 * - "anonymous": no bearer at all.
 * An empty or missing service key never matches.
 */
export function classifyCaller(
  authHeader: string | null | undefined,
  serviceRoleKey: string | null | undefined,
): CallerClass {
  const token = bearerToken(authHeader);
  if (!token) return { kind: "anonymous" };
  if (serviceRoleKey && timingSafeEqual(token, serviceRoleKey)) return { kind: "internal" };
  return { kind: "user", token };
}

/** True when `role` is one of `allowed` (case-insensitive). */
export function roleAllowed(role: string | null | undefined, allowed: readonly string[]): boolean {
  if (!role) return false;
  const r = role.toLowerCase();
  return allowed.some((a) => a.toLowerCase() === r);
}

export const ADMIN_ROLES = ["admin", "super_admin"] as const;
export const OPERATOR_ROLES = ["admin", "super_admin", "manager", "operator", "coordinator"] as const;

/** Comma/semicolon/whitespace separated list from an environment variable, lower-cased. */
export function parseList(value: string | null | undefined): string[] {
  if (!value) return [];
  return value
    .split(/[,;\s]+/)
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
}

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]+$/;

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  return EMAIL_RE.test(v) && v.length <= 254 ? v : null;
}

/** E.164 phone number (optionally prefixed with "whatsapp:"), normalised without the prefix. */
export function normalizePhone(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim().replace(/^whatsapp:/i, "").replace(/[\s().-]/g, "");
  return /^\+[1-9]\d{7,14}$/.test(v) ? v : null;
}

function toArray(value: unknown): unknown[] {
  if (value === undefined || value === null || value === "") return [];
  return Array.isArray(value) ? value : [value];
}

export interface RecipientDecision {
  recipients: string[];
  rejected: string[];
}

/**
 * Recipients a request may address.
 * Requested addresses are kept only when they appear in `allowed` (configured list) or
 * equal `self` (the authenticated caller). When nothing is requested, `fallback` is used.
 * Invalid or unlisted addresses are returned in `rejected` and never sent to.
 */
export function restrictRecipients(
  requested: unknown,
  opts: {
    allowed: readonly string[];
    self?: string | null;
    fallback?: readonly string[];
    normalize?: (v: unknown) => string | null;
  },
): RecipientDecision {
  const normalize = opts.normalize ?? normalizeEmail;
  const allowed = new Set(opts.allowed.map((a) => normalize(a)).filter((a): a is string => !!a));
  const self = opts.self ? normalize(opts.self) : null;
  const items = toArray(requested);
  const recipients: string[] = [];
  const rejected: string[] = [];

  const source = items.length > 0 ? items : [...(opts.fallback ?? [])];
  for (const item of source) {
    const n = normalize(item);
    if (n && (allowed.has(n) || n === self)) {
      if (!recipients.includes(n)) recipients.push(n);
    } else {
      rejected.push(typeof item === "string" ? item : String(item));
    }
  }
  return { recipients, rejected };
}

/** Allowed API paths for a gateway, exact match after trimming a trailing slash. */
export function isKnownPath(path: string, known: readonly string[]): boolean {
  const p = path.replace(/\/+$/, "") || "/";
  return known.includes(p);
}

/** Size in bytes of a base64 payload (data URL prefix ignored). */
export function base64Size(value: unknown): number {
  if (typeof value !== "string") return 0;
  const b64 = value.includes(",") ? value.slice(value.indexOf(",") + 1) : value;
  const clean = b64.replace(/\s/g, "");
  const padding = clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

/**
 * Valid, de-duplicated e-mail addresses from a free list, capped at `max`.
 * For flows where the user legitimately types external recipients (e.g. inspection
 * reports to a shipowner); the caller must still be authenticated.
 */
export function sanitizeRecipients(values: unknown, max: number): RecipientDecision {
  const recipients: string[] = [];
  const rejected: string[] = [];
  for (const item of toArray(values).flatMap((v) => (Array.isArray(v) ? v : [v]))) {
    const n = normalizeEmail(item);
    if (!n) {
      rejected.push(typeof item === "string" ? item : String(item));
    } else if (!recipients.includes(n)) {
      if (recipients.length < max) recipients.push(n);
      else rejected.push(n);
    }
  }
  return { recipients, rejected };
}
