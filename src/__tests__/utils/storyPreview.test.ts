/**
 * @jest-environment jsdom
 */
import { PATH_TYPE } from "@models";
import {
  getStoryOpening,
  getStoryPreviewDocument,
  getThemePreviewDocument,
  getThemePreviewRun,
  StoryPreviewRun,
} from "@utils";
import { exampleStories } from "../../examples";
import { createStoryView } from "../../lib/story-view";
import { getThemeCss, themes } from "../../themes";
import { node, path, story } from "../fixtures/storyBuilder";

const drawPreview = (html: string, run: StoryPreviewRun) => {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const doc = document;
  window.scrollTo = jest.fn();
  doc.head.innerHTML = parsed.head.innerHTML;
  doc.body.innerHTML = parsed.body.innerHTML;
  createStoryView(doc, { submit: jest.fn(), restart: jest.fn(), skip: jest.fn() }).render(run.state, run.story, false);
  return doc;
};

describe("getStoryOpening", () => {
  it("stops at the first node that waits for the reader", () => {
    const opening = getStoryOpening(
      story(
        [node("a", "First", { pathType: PATH_TYPE.BUTTON, pathOptions: { buttons: [{ id: "go", label: "Go" }] } }), node("b", "Second")],
        [path("a", "b")],
      ),
    );
    expect(opening.state.inputMode).toBe("button");
    expect(opening.state.outputLog.map((entry) => entry.nodeId)).toEqual(["a"]);
  });

  it("moves on through Auto nodes and delays", () => {
    const opening = getStoryOpening(
      story(
        [
          node("a", "First", { pathType: PATH_TYPE.AUTO }),
          node("b", "Second", { pathType: PATH_TYPE.AUTO, delay: 1500 }),
          node("c", "Third"),
        ],
        [path("a", "b"), path("b", "c")],
      ),
    );
    expect(opening.state.inputMode).toBe("text");
    expect(opening.state.outputLog.map((entry) => entry.nodeId)).toEqual(["a", "b", "c"]);
  });

  it("stops where the story ends", () => {
    const opening = getStoryOpening(story([node("a", "The end", { isEndNode: true })], []));
    expect(opening.state.inputMode).toBe("ended");
  });

  it("stops on a loop of Auto nodes", () => {
    const opening = getStoryOpening(
      story(
        [node("a", "Round", { pathType: PATH_TYPE.AUTO }), node("b", "And round", { pathType: PATH_TYPE.AUTO })],
        [path("a", "b"), path("b", "a")],
      ),
    );
    expect(["auto", "ended"]).toContain(opening.state.inputMode);
  });

  it("builds each story's opening once", () => {
    const s = story([node("a", "First")], []);
    expect(getStoryOpening(s)).toBe(getStoryOpening(s));
  });
});

describe("getStoryPreviewDocument", () => {
  it("styles the story's page with its theme and then its custom CSS, without scripts or autofocus", () => {
    const s = story([node("a", "First")], [], {
      title: "The Ferry",
      blurb: "A crossing in the fog.",
      theme: "console",
      customCss: "#title { color: teal; }",
      script: "sequill.define('x', () => 1);",
    });
    const html = getStoryPreviewDocument(s);
    expect(html.indexOf(getThemeCss("console"))).toBeLessThan(html.indexOf("#title { color: teal; }"));
    expect(html).toContain("A crossing in the fog.");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("sequill.define");
    expect(html).not.toContain("autofocus");
  });

  it("writes the story's language and Restart label", () => {
    const html = getStoryPreviewDocument(story([node("a", "Premier")], [], { language: "fr", restartLabel: "Recommencer" }));
    expect(html).toContain('<html lang="fr">');
    expect(html).toContain(">Recommencer</button>");
  });

  it.each(exampleStories.map((example) => [example.title, example] as const))(
    "draws %s's opening on its page",
    (_title, example) => {
      const opening = getStoryOpening(example);
      const doc = drawPreview(getStoryPreviewDocument(example), opening);
      expect(doc.getElementById("title")?.textContent).toBe(example.title);
      expect(doc.querySelectorAll("#output .node.current")).toHaveLength(1);
      expect(["text", "choice"]).toContain(doc.body.dataset.state);
    },
  );
});

describe("getThemePreviewRun", () => {
  it("plays The Ferry to the fare's choices, after a typed reply", () => {
    const { state } = getThemePreviewRun("inkwell");
    expect(state.inputMode).toBe("button");
    expect(state.buttons.map((b) => b.label)).toEqual(["Pay the fare", "Wait"]);
    expect(state.outputLog.map((entry) => entry.type)).toEqual(["node-content", "user-response", "node-content"]);
  });

  it("shows a picture only for themes that pin one", () => {
    const pictured = themes.filter((theme) => theme.picture).map((theme) => theme.id);
    expect(pictured).toEqual(["spotlight", "rosewater", "pocket", "letterbox", "bitquest", "gloam"]);
    for (const theme of themes) {
      const opening = getThemePreviewRun(theme.id).state.outputLog[0].content;
      expect(opening.includes("<img")).toBe(theme.picture === true);
    }
  });

  it("builds each theme's run once", () => {
    expect(getThemePreviewRun("gloam")).toBe(getThemePreviewRun("gloam"));
  });
});

describe("getThemePreviewDocument", () => {
  it("styles the sample's page with the theme's own CSS, with square pixels", () => {
    const html = getThemePreviewDocument("phosphor");
    expect(html).toContain(getThemeCss("phosphor"));
    expect(html).toContain("image-rendering: pixelated");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("autofocus");
  });

  it.each(themes.map((theme) => theme.id))("draws The Ferry on %s's page", (themeId) => {
    const doc = drawPreview(getThemePreviewDocument(themeId), getThemePreviewRun(themeId));
    expect(doc.body.dataset.state).toBe("choice");
    expect(doc.querySelectorAll("#output .node")).toHaveLength(2);
    expect(doc.querySelector(".node.current")?.textContent).toBe("“Two coins. Same as always.”");
    expect(doc.querySelector(".previousResponse")?.textContent).toBe("The island");
    expect([...doc.querySelectorAll("#buttons button")].map((b) => b.textContent)).toEqual(["Pay the fare", "Wait"]);
  });
});
