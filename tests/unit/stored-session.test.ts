import { describe, it, expect } from "vitest";
import { isCorruptedStoredSession } from "@/lib/auth/stored-session";

const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJxYSJ9.c2lnbmF0dXJl";

describe("isCorruptedStoredSession", () => {
  it("mantém sessão válida com refresh token curto (formato atual do GoTrue, 12 chars)", () => {
    expect(isCorruptedStoredSession({ access_token: jwt, refresh_token: "abcdefghijkl" })).toBe(false);
  });
  it("detecta access token que não é JWT", () => {
    expect(isCorruptedStoredSession({ access_token: "truncado", refresh_token: "abcdefghijkl" })).toBe(true);
    expect(isCorruptedStoredSession({ access_token: "a..c", refresh_token: "abcdefghijkl" })).toBe(true);
  });
  it("detecta refresh token vazio ou de tipo errado", () => {
    expect(isCorruptedStoredSession({ access_token: jwt, refresh_token: "" })).toBe(true);
    expect(isCorruptedStoredSession({ access_token: jwt, refresh_token: 42 })).toBe(true);
  });
  it("ignora valores que não são sessão", () => {
    expect(isCorruptedStoredSession(null)).toBe(false);
    expect(isCorruptedStoredSession("pkce-verifier")).toBe(false);
    expect(isCorruptedStoredSession({ theme: "dark" })).toBe(false);
  });
});
