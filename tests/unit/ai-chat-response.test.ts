import { describe, expect, it } from "vitest";
import { aiChatText } from "@/lib/ai/ai-chat-response";

describe("aiChatText", () => {
  it("lê o formato real da função ai-chat ({ reply })", () => {
    expect(aiChatText({ reply: "Resposta real", model: "m" })).toBe("Resposta real");
  });
  it("aceita formatos antigos", () => {
    expect(aiChatText({ response: "r" })).toBe("r");
    expect(aiChatText({ answer: "a" })).toBe("a");
    expect(aiChatText({ choices: [{ message: { content: "c" } }] })).toBe("c");
  });
  it("retorna vazio para erro ou ausência", () => {
    expect(aiChatText(null)).toBe("");
    expect(aiChatText({ error: "Rate limit" })).toBe("");
    expect(aiChatText({ reply: "   " })).toBe("");
  });
});
