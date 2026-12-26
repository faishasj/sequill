import { parse, Token } from "acorn";

export type ScriptToken = Token & { value?: unknown };

export interface ScriptSyntaxError {
  message: string;
  /** Offset in the script. */
  at: number;
}

/**
 * Parse as a classic script starting on the line after its tag; never execute it. Use Acorn because web
 * CSP forbids `new Function`. Tokens read are added to `tokens`, with offsets in the script.
 */
export const checkScriptSyntax = (script: string, tokens?: ScriptToken[]): ScriptSyntaxError | null => {
  try {
    parse(`\n${script}`, {
      ecmaVersion: "latest",
      sourceType: "script",
      allowHashBang: false,
      onToken: tokens && ((token) => tokens.push({ ...token, start: token.start - 1, end: token.end - 1 })),
    });
    return null;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    const pos = (error as SyntaxError & { pos?: number }).pos ?? script.length + 1;
    return {
      // acorn ends its message with the error's (line:column), which counts the added line.
      message: error.message.replace(/\s*\(\d+:\d+\)$/, ""),
      at: Math.max(0, pos - 1),
    };
  }
};
