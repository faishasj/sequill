import { Story } from "@models";
import { getCursorCss, migrateCursor } from "@utils";
import { minimalStory } from "../fixtures/stories";

const withCursor = (cursor: unknown, customCss?: string): Story =>
  ({ ...minimalStory, cursor, customCss }) as unknown as Story;

describe("getCursorCss", () => {
  it("draws the cursor before the reply field and each echoed reply", () => {
    expect(getCursorCss("$ ")).toBe(
      "/* The prompt from the Cursor setting, which Sequill no longer has */\n" +
        "#cursor::before,\n" +
        '.previousResponse p::before { content: "$ "; white-space: pre; }',
    );
  });

  it("hides the theme's prompt for an empty cursor", () => {
    expect(getCursorCss("")).toContain("content: none;");
  });

  it("keeps the text of a cursor written as HTML", () => {
    expect(getCursorCss("<b>&gt;&gt;</b>&nbsp;")).toContain('content: ">> ";');
  });

  it("escapes quotes, backslashes and line breaks for a CSS string", () => {
    expect(getCursorCss('a"b\\c\nd')).toContain('content: "a\\"b\\\\c\\A d";');
  });
});

describe("migrateCursor", () => {
  it("returns the same story when it has no cursor", () => {
    expect(migrateCursor(minimalStory)).toBe(minimalStory);
  });

  it("drops the old default cursor without adding CSS", () => {
    const story = migrateCursor(withCursor("> "));
    expect("cursor" in story).toBe(false);
    expect(story.customCss).toBeUndefined();
  });

  it("adds a custom cursor's CSS after the story's own", () => {
    const story = migrateCursor(withCursor("$ ", "body { color: red; }\n\n"));
    expect("cursor" in story).toBe(false);
    expect(story.customCss).toBe(`body { color: red; }\n\n${getCursorCss("$ ")}\n`);
  });

  it("makes the custom CSS when the story has none", () => {
    expect(migrateCursor(withCursor("")).customCss).toBe(`${getCursorCss("")}\n`);
  });

  it("drops a cursor that isn't text", () => {
    const story = migrateCursor(withCursor(null));
    expect("cursor" in story).toBe(false);
    expect(story.customCss).toBeUndefined();
  });
});
