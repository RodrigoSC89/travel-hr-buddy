import { describe, it, expect } from "vitest";
import { resolveActiveNavPath } from "@/lib/nav-active";

const ops = ["/ops?tab=maritime", "/ops?tab=fleet", "/ops?tab=voyage"];

describe("resolveActiveNavPath", () => {
  it("highlights only the entry whose tab matches", () => {
    expect(resolveActiveNavPath(ops, { pathname: "/ops", search: "?tab=voyage" })).toBe("/ops?tab=voyage");
  });
  it("falls back to the first entry of the hub when there is no tab", () => {
    expect(resolveActiveNavPath(ops, { pathname: "/ops", search: "" })).toBe("/ops?tab=maritime");
  });
  it("prefers a plain entry over the fallback", () => {
    const items = ["/command", "/command?tab=comms-alerts"];
    expect(resolveActiveNavPath(items, { pathname: "/command", search: "" })).toBe("/command");
    expect(resolveActiveNavPath(items, { pathname: "/command", search: "?tab=comms-alerts" })).toBe("/command?tab=comms-alerts");
  });
  it("returns null when nothing matches", () => {
    expect(resolveActiveNavPath(ops, { pathname: "/crew", search: "" })).toBeNull();
  });
  it("supports aliases such as / → /command", () => {
    expect(resolveActiveNavPath(["/command", "/ai"], { pathname: "/", search: "" }, { "/": "/command" })).toBe("/command");
  });
  it("does not match a sibling path that only shares a prefix", () => {
    expect(resolveActiveNavPath(["/ai"], { pathname: "/aircraft", search: "" })).toBeNull();
  });
});
