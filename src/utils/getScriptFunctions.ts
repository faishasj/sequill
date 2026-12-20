export interface ScriptFunction {
  name: string;
  /** 1-based. */
  line: number;
}

const DEFINE = /\bsequill\s*\.\s*define\s*\(\s*(["'`])([A-Za-z_]\w*)\1/g;

/**
 * Every literal name passed to `sequill.define` in `script`, in order, repeats included. A name
 * built at run time isn't found.
 */
export const getScriptFunctions = (script: string | undefined): ScriptFunction[] =>
  Array.from((script ?? "").matchAll(DEFINE), (m) => ({
    name: m[2],
    line: script.slice(0, m.index).split("\n").length,
  }));
