import { COMPARATOR, CONNECTIVE, newNode, PATH_TYPE } from "@models";
import { getContentLinks, getLinkShortcut, getNodeChoices, getPathsSelecting, markLinkConditions } from "@utils";
import { link, linkedProse, path, responseIs } from "../fixtures/storyBuilder";

describe("getContentLinks", () => {
  it("lists links in reading order, labelled by their text", () => {
    const content = linkedProse("Go ", link("n", "north"), " or ", link("s", "south"));
    expect(getContentLinks(content)).toEqual([
      { id: "n", label: "north" },
      { id: "s", label: "south" },
    ]);
  });

  it("finds links nested in lists and quotes", () => {
    const content = {
      children: [
        {
          type: "bulleted-list" as const,
          children: [{ type: "list-item" as const, children: [link("a", "Ask")] }],
        },
      ],
    };
    expect(getContentLinks(content)).toEqual([{ id: "a", label: "Ask" }]);
  });

  it("joins a label's marked runs and collapses whitespace", () => {
    const content = {
      children: [
        {
          type: "link" as const,
          id: "l",
          children: [{ text: " Open  the ", bold: true }, { text: "door\n" }],
        },
      ],
    };
    expect(getContentLinks(content)).toEqual([{ id: "l", label: "Open the door" }]);
  });

  it("keeps the first link when an id repeats", () => {
    const content = linkedProse(link("l", "first"), link("l", "second"));
    expect(getContentLinks(content)).toEqual([{ id: "l", label: "first" }]);
  });

  it("ignores a blank link, which saved content can hold", () => {
    const content = linkedProse("Go ", link("l", " "), { type: "link" as const, id: "e", children: [{ text: "" }] });
    expect(getContentLinks(content)).toEqual([]);
  });

  it("ignores a link without an id", () => {
    const content = { children: [{ type: "link" as const, children: [{ text: "x" }] }] };
    expect(getContentLinks(content)).toEqual([]);
  });

  it("is empty without content", () => {
    expect(getContentLinks(undefined)).toEqual([]);
  });
});

describe("getNodeChoices", () => {
  it("lists buttons, then links", () => {
    const data = {
      ...newNode(PATH_TYPE.BUTTON).data,
      content: linkedProse("Go ", link("l", "left")),
      pathOptions: { buttons: [{ id: "b", label: "Wait" }] },
    };
    expect(getNodeChoices(data).map((c) => c.id)).toEqual(["b", "l"]);
  });
});

describe("getLinkShortcut", () => {
  it("finds a [[label]] closed at the end", () => {
    expect(getLinkShortcut("You can [[open the door]]")).toEqual({ start: 8, label: "open the door" });
  });

  it("trims the label", () => {
    expect(getLinkShortcut("[[ go ]]")).toEqual({ start: 0, label: "go" });
  });

  it.each([
    ["an unclosed link", "[[go]"],
    ["text after the link", "[[go]] now"],
    ["a blank label", "[[  ]]"],
    ["an empty label", "[[]]"],
    ["a bracket inside the label", "[[a]b]]"],
    ["single brackets", "[go]"],
  ])("ignores %s", (_case, text) => {
    expect(getLinkShortcut(text)).toBeNull();
  });

  it("takes the innermost [[ when brackets repeat", () => {
    expect(getLinkShortcut("[[[[go]]")).toEqual({ start: 2, label: "go" });
  });
});

describe("getPathsSelecting", () => {
  const scoreIs = { variable: "score", comparator: COMPARATOR.EQUAL_TO, value: "b-yes" };

  it("finds paths with a condition selecting one of the choices", () => {
    const yes = path("a", "y", [responseIs("b-yes")]);
    const no = path("a", "n", [responseIs("b-no")]);
    const either = path("a", "e", [{ ...responseIs("b-maybe"), connective: CONNECTIVE.OR }, responseIs("b-yes")]);
    expect(getPathsSelecting([yes, no, either], ["b-yes"])).toEqual([yes, either]);
  });

  it("ignores unconditional paths and conditions on other variables", () => {
    expect(getPathsSelecting([path("a", "z"), path("a", "s", [scoreIs])], ["b-yes"])).toEqual([]);
  });

  it("finds nothing for no choices", () => {
    expect(getPathsSelecting([path("a", "y", [responseIs("b-yes")])], [])).toEqual([]);
  });
});

describe("markLinkConditions", () => {
  const content = linkedProse(link("l1", "go"));
  const choiceData = { ...newNode(PATH_TYPE.BUTTON).data, content, pathOptions: { buttons: [{ id: "b1", label: "Wait" }] } };
  const textData = { ...newNode(PATH_TYPE.TEXT).data, content };
  const linkIs = (id: string) => ({ ...responseIs(id), choice: true as const });

  it("marks a Choice node's link conditions, not its button ones, on a change to Text", () => {
    const out = [path("a", "b", [responseIs("l1")]), path("a", "c", [responseIs("b1")]), path("a", "d")];
    const changed = markLinkConditions(choiceData, out, PATH_TYPE.TEXT);
    expect(changed.map((p) => p.target)).toEqual(["b"]);
    expect(changed[0].data?.conditions).toEqual([linkIs("l1")]);
  });

  it("marks them on a change to Auto too, so a change back keeps them", () => {
    expect(markLinkConditions(choiceData, [path("a", "b", [responseIs("l1")])], PATH_TYPE.AUTO)).toHaveLength(1);
  });

  it("unmarks a Text node's link conditions on a change to Choice", () => {
    const changed = markLinkConditions(textData, [path("a", "b", [linkIs("l1")]), path("a", "c", [responseIs("go")])], PATH_TYPE.BUTTON);
    expect(changed.map((p) => p.data?.conditions)).toEqual([[responseIs("l1")]]);
  });

  it("leaves a Text node's conditions alone on a change to Auto", () => {
    expect(markLinkConditions(textData, [path("a", "b", [linkIs("l1")])], PATH_TYPE.AUTO)).toEqual([]);
  });
});
