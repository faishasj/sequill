const ACCENTS: Record<string, string> = {
  a: "à", b: "ƀ", c: "ç", d: "ð", e: "é", f: "ƒ", g: "ĝ", h: "ĥ", i: "î", j: "ĵ", k: "ķ", l: "ļ", m: "ɱ",
  n: "ñ", o: "ö", p: "þ", q: "ǫ", r: "ŕ", s: "š", t: "ţ", u: "û", v: "ṽ", w: "ŵ", x: "ẋ", y: "ý", z: "ž",
  A: "À", B: "Ɓ", C: "Ç", D: "Ð", E: "É", F: "Ƒ", G: "Ĝ", H: "Ĥ", I: "Î", J: "Ĵ", K: "Ķ", L: "Ļ", M: "Ṁ",
  N: "Ñ", O: "Ö", P: "Þ", Q: "Ǫ", R: "Ŕ", S: "Š", T: "Ţ", U: "Û", V: "Ṽ", W: "Ŵ", X: "Ẋ", Y: "Ý", Z: "Ž",
};

/** Preserve interpolation, Trans tags, nested messages and story placeholders. */
const VERBATIM = /(\{\{[^}]*\}\}|\{[^{}]*\}|<\/?\w+\s*\/?>|\$t\([^)]*\))/;

/** One message, accented, about a third longer, and bracketed so cut-off text shows. */
export const pseudoLocalizeText = (text: string): string => {
  if (!text) return text;
  const parts = text.split(VERBATIM);
  const body = parts
    .map((part, i) => (i % 2 === 1 ? part : part.replace(/[A-Za-z]/g, (c) => ACCENTS[c] ?? c)))
    .join("");
  const letters = parts.filter((_, i) => i % 2 === 0).join("").replace(/[^A-Za-z]/g, "").length;
  const padding = "~".repeat(Math.ceil(letters * 0.3));
  return `[${body}${padding ? ` ${padding}` : ""}]`;
};

type Messages = { [key: string]: string | Messages };

export const pseudoLocalize = <T extends Messages>(messages: T): T =>
  Object.fromEntries(
    Object.entries(messages).map(([key, value]) => [
      key,
      typeof value === "string" ? pseudoLocalizeText(value) : pseudoLocalize(value),
    ]),
  ) as T;
