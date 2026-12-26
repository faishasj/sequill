/**
 * @jest-environment jsdom
 */
import { getThemeCss } from "../../themes";

const node = (text: string) => `<div class="node"><p>${text}</p></div>`;
const reply = (text: string) => `<div class="previousResponse"><p>${text}</p></div>`;
const error = (text: string) => `<div class="node errorMessage"><p>${text}</p></div>`;

describe.each([["bitquest"], ["gloam"]])("%s", (id) => {
  const css = getThemeCss(id);
  const [selectors, declarations] = css.slice(css.indexOf("#output > :has(~ ")).split("}")[0].split(" {");

  const isHidden = (entry: Element, entries: Element[]) => {
    const later = document.createElement("div");
    later.append(...entries.slice(entries.indexOf(entry) + 1).map((sibling) => sibling.cloneNode(true)));
    return selectors
      .split(",\n")
      .some((selector) => later.querySelector(`:scope > ${selector.slice("#output > :has(~ ".length, -1)}`));
  };

  it.each([
    ["every node before the first reply", [node("a"), node("b")], ["a", "b"]],
    ["the latest reply and the nodes after it", [node("a"), reply("1"), node("b"), reply("2"), node("c"), node("d")], ["2", "c", "d"]],
    ["the latest reply while the next node is delayed", [node("a"), reply("1"), node("b"), reply("2")], ["2"]],
    ["the current step under a reply that got an error", [node("a"), reply("1"), node("b"), reply("2"), error("e")], ["1", "b", "2", "e"]],
    ["the next step once a reply after an error matches", [node("a"), reply("1"), error("e"), reply("2"), node("b")], ["2", "b"]],
  ])("shows %s", (_name, html, visible) => {
    document.body.innerHTML = html.join("");
    const entries = Array.from(document.body.children);
    expect(entries.filter((entry) => !isHidden(entry, entries)).map((entry) => entry.textContent)).toEqual(visible);
  });

  it("hides earlier entries without removing their pictures", () => {
    expect(declarations).toContain("visibility: hidden;");
    expect(declarations).not.toContain("display: none;");
  });

  it("positions entries, so custom CSS can anchor to them", () => {
    expect(css).toContain("#output > * { position: relative;");
  });

  it("draws pictures from only the 20 latest nodes that have one", () => {
    expect(css).toContain(".node:nth-last-child(n + 21 of .node:has(img)) img { display: none; }");
  });
});
