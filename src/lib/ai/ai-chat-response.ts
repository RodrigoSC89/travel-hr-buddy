/**
 * Single reader for the `ai-chat` edge function response.
 *
 * The function returns `{ reply, model, agentId, ... }`. Most callers were written
 * against other shapes (`response`, `answer`, OpenAI `choices[0].message.content`)
 * and therefore always fell back to canned text. Read the text through this helper.
 * Older shapes stay accepted so a future server change does not break callers.
 */
export function aiChatText(data: unknown): string {
  if (!data || typeof data !== "object") return typeof data === "string" ? data : "";
  const d = data as Record<string, unknown>;
  for (const key of ["reply", "response", "answer", "content", "text"]) {
    const v = d[key];
    if (typeof v === "string" && v.trim()) return v;
  }
  const choices = d.choices;
  if (Array.isArray(choices)) {
    const content = (choices[0] as { message?: { content?: unknown } } | undefined)?.message?.content;
    if (typeof content === "string") return content;
  }
  const message = d.message;
  if (typeof message === "string") return message;
  return "";
}
