import { describe, it, expect, vi } from "vitest";

const createSignedUrl = vi.fn(async (path: string) => ({ data: { signedUrl: `signed://${path}` }, error: null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ createSignedUrl }) } },
}));

import { evidenceObjectPath, signedEvidenceUrl } from "@/lib/storage/private-evidence";

describe("private PEOTRAM evidence", () => {
  it("keeps a stored object path", () => {
    expect(evidenceObjectPath("audit-1/item-2/170.jpg")).toBe("audit-1/item-2/170.jpg");
  });
  it("converts the old public URL to the object path", () => {
    const old = "https://example.supabase.co/storage/v1/object/public/peotram-evidence/audit-1/item%202/170.jpg";
    expect(evidenceObjectPath(old)).toBe("audit-1/item 2/170.jpg");
  });
  it("does not sign URLs from other places", async () => {
    expect(evidenceObjectPath("https://cdn.example.com/x.jpg")).toBeNull();
    expect(await signedEvidenceUrl("https://cdn.example.com/x.jpg")).toBe("https://cdn.example.com/x.jpg");
  });
  it("signs stored paths and old public URLs alike", async () => {
    expect(await signedEvidenceUrl("a/b.png")).toBe("signed://a/b.png");
    expect(await signedEvidenceUrl("https://h/storage/v1/object/public/peotram-evidence/a/b.png")).toBe("signed://a/b.png");
  });
});
