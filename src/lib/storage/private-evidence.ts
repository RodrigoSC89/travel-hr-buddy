import { supabase } from "@/integrations/supabase/client";

/** Private bucket for PEOTRAM audit evidence (read with short-lived signed URLs). */
export const PEOTRAM_EVIDENCE_BUCKET = "peotram-evidence";
const SIGNED_URL_SECONDS = 60 * 60;

/**
 * Evidence is stored as an object path. Older records hold the public URL that the
 * bucket used to serve; both forms resolve to the same path.
 */
export function evidenceObjectPath(stored: string, bucket = PEOTRAM_EVIDENCE_BUCKET): string | null {
  if (!stored) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const at = stored.indexOf(marker);
  if (at >= 0) return decodeURIComponent(stored.slice(at + marker.length).split("?")[0]);
  if (/^[a-z]+:\/\//i.test(stored)) return null; // some other URL: not ours to sign
  return stored.replace(/^\/+/, "");
}

/** Signed URL for a stored evidence value; foreign URLs are returned unchanged. */
export async function signedEvidenceUrl(stored: string, bucket = PEOTRAM_EVIDENCE_BUCKET): Promise<string | null> {
  const path = evidenceObjectPath(stored, bucket);
  if (path === null) return /^https?:\/\//i.test(stored) ? stored : null;
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, SIGNED_URL_SECONDS);
  return error ? null : data.signedUrl;
}
