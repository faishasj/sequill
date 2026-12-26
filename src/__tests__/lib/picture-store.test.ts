import { buildRunStory, engine, RunState } from "../../lib/engine";
import { createPictureStore } from "../../lib/picture-store";
import { blocksNode, branch, conditional, paragraph, path, story } from "../fixtures/storyBuilder";

const url = (name: string) => `data:image/png;base64,${name.repeat(500)}`;
const picture = (src: string) => ({ type: "image" as const, url: src, children: [{ text: "" }] });
const img = (src: string) => `<img src="${src}">`;

const web = "https://example.com/garden.png";
const runStory = buildRunStory(
  story(
    [
      blocksNode("a", [picture(url("hall")), picture(url("bath")), picture(web), paragraph("Name?")]),
      blocksNode("b", [conditional(branch([], picture(url("attic")))), paragraph("Bye")]),
    ],
    [path("a", "b")],
  ),
);

const start = engine.start(runStory);
const withContent = (content: string): RunState => ({
  ...start,
  outputLog: [{ ...start.outputLog[0], content }],
});
const contentOf = (state: RunState) => state.outputLog.map((entry) => entry.content);

describe("createPictureStore", () => {
  const { pack, unpack } = createPictureStore(runStory);

  it("packs a story's embedded pictures into short references and unpacks them again", () => {
    const packed = JSON.stringify(pack(start));
    expect(start.outputLog[0].content).toContain(img(url("hall")));
    expect(packed).not.toContain("data:image");
    expect(packed.length).toBeLessThan(JSON.stringify(start).length / 5);
    expect(unpack(JSON.parse(packed))).toEqual(JSON.parse(JSON.stringify(start)));
  });

  it("gives pictures of the same size different references", () => {
    const [content] = contentOf(pack(withContent(img(url("hall")) + img(url("bath")))));
    const references = content.match(/sequill-picture:[^"]*/g);
    expect(new Set(references).size).toBe(2);
  });

  it("finds pictures inside conditionals", () => {
    const state = withContent(img(url("attic")));
    expect(contentOf(pack(state))[0]).toMatch(/^<img src="sequill-picture:\d+-\d+">$/);
    expect(contentOf(unpack(pack(state)))).toEqual(contentOf(state));
  });

  it("converts the node waiting on a delay", () => {
    const pending = { content: img(url("hall")), nodeId: "b", delay: 500, then: "text" as const, buttons: [] as [] };
    const packed = pack({ ...start, pending });
    expect(packed.pending.content).toContain("sequill-picture:");
    expect(unpack(packed).pending).toEqual(pending);
  });

  it("leaves linked pictures and embedded ones the story doesn't have as they are", () => {
    const state = withContent(img(web) + img(url("porch")));
    expect(contentOf(pack(state))).toEqual(contentOf(state));
    expect(contentOf(unpack(state))).toEqual(contentOf(state));
  });

  it("leaves out references to pictures the story no longer has", () => {
    expect(contentOf(unpack(withContent(`${img("sequill-picture:1-1")}<p>Name?</p>`)))).toEqual(["<p>Name?</p>"]);
  });

  it("leaves replies as typed", () => {
    const reply = { type: "user-response" as const, content: img("sequill-picture:1-1") };
    const state = { ...start, outputLog: [reply] };
    expect(contentOf(unpack(pack(state)))).toEqual([reply.content]);
  });

  it("packs each entry once, however often the run is saved", () => {
    const first = pack(start);
    const reply = { type: "user-response" as const, content: "Ada" };
    const second = pack({ ...start, outputLog: [...start.outputLog, reply] });
    expect(second.outputLog[0]).toBe(first.outputLog[0]);
  });

  it("doesn't change the state it's given", () => {
    const before = JSON.stringify(start);
    pack(start);
    expect(JSON.stringify(start)).toBe(before);
  });
});
