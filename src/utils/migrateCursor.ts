import { Story } from "@models";

/** The Cursor setting's default, which themes now draw for themselves. */
const OLD_DEFAULT_CURSOR = "> ";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };

/** The old cursor was written to the page as HTML: keep its text. */
const getCursorText = (html: string): string =>
  html.replace(/<[^>]*>/g, "").replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name: string) => ENTITIES[name]);

const toCssString = (text: string): string =>
  `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, "\\A ")}"`;

/** Preserve an old cursor as CSS before the reply and echoed replies; empty hides the prompt. */
export const getCursorCss = (cursor: string): string => {
  const text = getCursorText(cursor);
  const content = text ? `${toCssString(text)}; white-space: pre` : "none";
  return `/* The prompt from the Cursor setting, which Sequill no longer has */
#cursor::before,
.previousResponse p::before { content: ${content}; }`;
};

/** Migrate non-default legacy Cursor settings into custom CSS. */
export const migrateCursor = (story: Story): Story => {
  if (!("cursor" in story)) return story;
  const { cursor, ...rest } = story as Story & { cursor?: unknown };
  if (typeof cursor !== "string" || cursor === OLD_DEFAULT_CURSOR) return rest;
  const css = getCursorCss(cursor);
  return { ...rest, customCss: rest.customCss?.trim() ? `${rest.customCss.trimEnd()}\n\n${css}\n` : `${css}\n` };
};
