import { describe, it, expect } from "vitest";
import ts from "typescript";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// supabase/functions/ai-chat rejects a request without `message` or `messages`.
// Callers that sent `prompt` always failed (and the HR chatbot then showed made-up data).
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

function badAiChatCalls(file: string): string[] {
  const text = readFileSync(file, "utf8");
  if (!text.includes("ai-chat")) return [];
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const bad: string[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      node.expression.getText(sf).endsWith("functions.invoke") &&
      node.arguments[0] && ts.isStringLiteralLike(node.arguments[0]) && node.arguments[0].text === "ai-chat"
    ) {
      const opts = node.arguments[1];
      const body = opts && ts.isObjectLiteralExpression(opts)
        ? opts.properties.find((p) => p.name?.getText(sf) === "body")
        : undefined;
      if (body && ts.isPropertyAssignment(body) && ts.isObjectLiteralExpression(body.initializer)) {
        const keys = body.initializer.properties.map((p) => p.name?.getText(sf));
        if (!keys.includes("message") && !keys.includes("messages")) {
          bad.push(`${file}:${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1}`);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return bad;
}

describe("ai-chat callers", () => {
  it("every literal request body carries message or messages", () => {
    expect(walk("src").flatMap(badAiChatCalls)).toEqual([]);
  });
});
