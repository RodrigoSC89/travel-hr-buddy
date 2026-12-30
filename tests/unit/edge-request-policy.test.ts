import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  base64Size,
  bearerToken,
  classifyCaller,
  isKnownPath,
  normalizePhone,
  parseList,
  restrictRecipients,
  roleAllowed,
  sanitizeRecipients,
  timingSafeEqual,
} from "../../supabase/functions/_shared/request-policy";
import { hostMatches, validateOutboundUrl } from "../../supabase/functions/_shared/outbound-url";

describe("request-policy: caller classification", () => {
  const SERVICE = "service-role-key-value";

  it("reads only well-formed bearer tokens", () => {
    expect(bearerToken("Bearer abc")).toBe("abc");
    expect(bearerToken("bearer   abc ")).toBe("abc");
    expect(bearerToken("Basic abc")).toBeNull();
    expect(bearerToken("Bearer ")).toBeNull();
    expect(bearerToken(null)).toBeNull();
  });

  it("treats only the exact service key as internal", () => {
    expect(classifyCaller(`Bearer ${SERVICE}`, SERVICE)).toEqual({ kind: "internal" });
    expect(classifyCaller(`Bearer ${SERVICE}x`, SERVICE)).toEqual({ kind: "user", token: `${SERVICE}x` });
    expect(classifyCaller(undefined, SERVICE)).toEqual({ kind: "anonymous" });
  });

  it("never treats a caller as internal when the service key is not configured", () => {
    expect(classifyCaller("Bearer ", "")).toEqual({ kind: "anonymous" });
    expect(classifyCaller("Bearer anything", "")).toEqual({ kind: "user", token: "anything" });
    expect(classifyCaller("Bearer anything", undefined)).toEqual({ kind: "user", token: "anything" });
  });

  it("compares secrets in constant time and by exact value", () => {
    expect(timingSafeEqual("abc", "abc")).toBe(true);
    expect(timingSafeEqual("abc", "abd")).toBe(false);
    expect(timingSafeEqual("abc", "abcd")).toBe(false);
  });

  it("checks roles case-insensitively and rejects missing roles", () => {
    expect(roleAllowed("Admin", ["admin"])).toBe(true);
    expect(roleAllowed("user", ["admin", "super_admin"])).toBe(false);
    expect(roleAllowed(null, ["admin"])).toBe(false);
  });
});

describe("request-policy: recipients", () => {
  it("keeps only configured addresses or the caller's own address", () => {
    const d = restrictRecipients(["boss@corp.test", "stranger@evil.test", "ME@corp.test"], {
      allowed: ["boss@corp.test"],
      self: "me@corp.test",
    });
    expect(d.recipients).toEqual(["boss@corp.test", "me@corp.test"]);
    expect(d.rejected).toEqual(["stranger@evil.test"]);
  });

  it("ignores free-form addresses when nothing is configured", () => {
    const d = restrictRecipients("victim@elsewhere.test", { allowed: [], self: null });
    expect(d.recipients).toEqual([]);
    expect(d.rejected).toEqual(["victim@elsewhere.test"]);
  });

  it("uses the fallback list when the request names no recipient", () => {
    const d = restrictRecipients(undefined, { allowed: ["ops@corp.test"], fallback: ["ops@corp.test"] });
    expect(d.recipients).toEqual(["ops@corp.test"]);
  });

  it("rejects header-injection and malformed addresses", () => {
    const d = restrictRecipients(["a@corp.test\r\nBcc: x@evil.test", "not-an-email"], {
      allowed: ["a@corp.test"],
    });
    expect(d.recipients).toEqual([]);
  });

  it("normalises phone numbers to E.164 and restricts them to the list", () => {
    expect(normalizePhone("whatsapp:+55 (11) 99999-0000")).toBe("+5511999990000");
    expect(normalizePhone("11999990000")).toBeNull();
    const d = restrictRecipients(["+5511999990000", "+15550001111"], {
      allowed: ["+5511999990000"],
      normalize: normalizePhone,
    });
    expect(d.recipients).toEqual(["+5511999990000"]);
    expect(d.rejected).toEqual(["+15550001111"]);
  });

  it("caps free recipient lists and drops invalid entries", () => {
    const d = sanitizeRecipients(["a@x.test", "b@x.test", "A@x.test", "bad", "c@x.test"], 2);
    expect(d.recipients).toEqual(["a@x.test", "b@x.test"]);
    expect(d.rejected).toEqual(["bad", "c@x.test"]);
  });

  it("parses configured lists", () => {
    expect(parseList(" A@x.test, b@x.test ;c@x.test ")).toEqual(["a@x.test", "b@x.test", "c@x.test"]);
    expect(parseList(undefined)).toEqual([]);
  });
});

describe("request-policy: misc input validation", () => {
  it("matches only known gateway paths", () => {
    expect(isKnownPath("/weather/", ["/weather"])).toBe(true);
    expect(isKnownPath("/weather/../admin", ["/weather"])).toBe(false);
  });

  it("measures base64 payload size", () => {
    expect(base64Size("data:image/png;base64,QUJD")).toBe(3);
    expect(base64Size("QUI=")).toBe(2);
    expect(base64Size(42)).toBe(0);
  });
});

describe("outbound-url: permitted destinations", () => {
  const HOSTS = ["hooks.zapier.com", ".example-hooks.test"];

  it("accepts https URLs on the permitted list", () => {
    const r = validateOutboundUrl("https://hooks.zapier.com/hooks/catch/1/abc", HOSTS);
    expect(r.ok).toBe(true);
    expect(validateOutboundUrl("https://a.example-hooks.test/x", HOSTS).ok).toBe(true);
  });

  it.each([
    ["http://hooks.zapier.com/x", "https_required"],
    ["https://169.254.169.254/latest/meta-data", "ip_literal_not_allowed"],
    ["https://127.0.0.1/", "ip_literal_not_allowed"],
    ["https://2130706433/", "ip_literal_not_allowed"],
    ["https://0x7f.0.0.1/", "ip_literal_not_allowed"],
    ["https://[::1]/", "ip_literal_not_allowed"],
    ["https://localhost/", "local_host_not_allowed"],
    ["https://metadata.google.internal/", "local_host_not_allowed"],
    ["https://db.svc.local/", "local_host_not_allowed"],
    ["https://user:pass@hooks.zapier.com/", "credentials_not_allowed"],
    ["https://hooks.zapier.com:8443/", "port_not_allowed"],
    ["https://hooks.zapier.com.evil.test/", "host_not_permitted"],
    ["https://example-hooks.test/", "host_not_permitted"],
    ["file:///etc/passwd", "https_required"],
    ["not a url", "invalid_url"],
  ])("rejects %s", (url, reason) => {
    const r = validateOutboundUrl(url, HOSTS);
    expect(r).toEqual({ ok: false, reason });
  });

  it("permits nothing when the list is empty", () => {
    expect(validateOutboundUrl("https://hooks.zapier.com/x", [])).toEqual({ ok: false, reason: "host_not_permitted" });
  });

  it("matches hosts exactly or by sub-domain entry", () => {
    expect(hostMatches("hooks.zapier.com", "hooks.zapier.com")).toBe(true);
    expect(hostMatches("evilhooks.zapier.com", "hooks.zapier.com")).toBe(false);
    expect(hostMatches("a.b.test", ".b.test")).toBe(true);
    expect(hostMatches("b.test", ".b.test")).toBe(false);
  });
});

/**
 * Source checks: each function that sends messages or calls out authorises the caller
 * before reading the request body, and the outbound ones validate the destination.
 */
describe("edge functions authorise callers before acting", () => {
  const fn = (name: string) =>
    readFileSync(resolve(__dirname, "../../supabase/functions", name, "index.ts"), "utf8");

  const AUTHORISED = [
    "sendgrid-email",
    "twilio-alerts",
    "weekly-report-email",
    "send-chart-report",
    "send-beta-email",
    "send-mlc-report",
    "iot-anomaly-notify",
    "notify-slack",
    "send-restore-dashboard",
    "send-dashboard-report",
    "responsibility-matrix-dispatch",
    "webhook-dispatcher",
  ];

  it.each(AUTHORISED)("%s calls authorizeRequest before req.json()", (name) => {
    const src = fn(name);
    const auth = src.indexOf("authorizeRequest(req");
    const body = src.indexOf("req.json()");
    expect(auth, `${name} has no authorizeRequest`).toBeGreaterThan(-1);
    if (body > -1) expect(auth).toBeLessThan(body);
    // Authorisation comes before any service-role client is created in the handler.
    const serve = src.search(/(Deno\.)?serve\(/);
    const client = src.indexOf("createClient(", serve);
    if (client > -1) expect(auth).toBeLessThan(client);
  });

  it.each(["responsibility-matrix-dispatch", "webhook-dispatcher", "notify-slack"])(
    "%s validates outbound URLs",
    (name) => {
      expect(fn(name)).toContain("validateOutboundUrl");
    },
  );

  it("api-gateway validates API keys instead of accepting any token", () => {
    const src = fn("api-gateway");
    expect(src).toContain("validateApiKey(");
    expect(src).toContain("isKnownPath(");
  });

  it("send-restore-dashboard sends only to the authenticated caller", () => {
    const src = fn("send-restore-dashboard");
    expect(src).toContain("const recipientEmail = auth.caller.email;");
    expect(src).not.toMatch(/let recipientEmail = emailInput/);
  });
});
