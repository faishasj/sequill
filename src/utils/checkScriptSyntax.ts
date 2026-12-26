import { parse, Token } from "acorn";
import { lruMemoize } from "reselect";

export type ScriptToken = Token & { value?: unknown };

export interface ScriptSyntaxError {
  message: string;
  /** Offset in the script. */
  at: number;
}

export interface ParsedScript {
  tokens: readonly ScriptToken[];
  syntaxError: ScriptSyntaxError | null;
}

/**
 * Parse as a classic script starting on the line after its tag; never execute it. Use Acorn because web
 * CSP forbids `new Function`.
 */
export const parseScript = lruMemoize((script: string): ParsedScript => {
  const tokens: ScriptToken[] = [];
  try {
    parse(`\n${script}`, {
      ecmaVersion: "latest",
      sourceType: "script",
      allowHashBang: false,
      onToken: (token) => tokens.push({ ...token, start: token.start - 1, end: token.end - 1 }),
    });
    return { tokens, syntaxError: null };
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    const pos = (error as SyntaxError & { pos?: number }).pos ?? script.length + 1;
    return {
      tokens,
      syntaxError: {
        // acorn ends its message with the error's (line:column), which counts the added line.
        message: error.message.replace(/\s*\(\d+:\d+\)$/, ""),
        at: Math.max(0, pos - 1),
      },
    };
  }
});

export const checkScriptSyntax = (script: string): ScriptSyntaxError | null => parseScript(script).syntaxError;
