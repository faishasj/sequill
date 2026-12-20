import { parse } from "acorn";

export interface ScriptSyntaxError {
  message: string;
  /** Offset in the script. */
  at: number;
}

/**
 * Parse as a classic script starting on the line after its tag; never execute it. Use Acorn because web
 * CSP forbids `new Function`.
 */
export const checkScriptSyntax = (script: string): ScriptSyntaxError | null => {
  try {
    parse(`\n${script}`, { ecmaVersion: "latest", sourceType: "script", allowHashBang: false });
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
