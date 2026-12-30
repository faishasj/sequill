import { Story } from "@models";
import {
  addImageFiles,
  fitClipboardImages,
  getImageReference,
  fromImageDraft,
  getImageUses,
  getUsedImages,
  isIconStretched,
  isIconTooLarge,
  mapNodeImages,
  normalizeStory,
  shareEmbeddedImages,
} from "@utils";
import {
  blocksNode,
  branch,
  conditional,
  embeddedPicture,
  image,
  node,
  paragraph,
  picture,
  story,
} from "../fixtures/storyBuilder";

const HALL = image("hall").data;
const ATTIC = image("attic").data;
const names = ({ images }: Pick<Story, "images">) => images.map(({ name }) => name);

describe("shareEmbeddedImages", () => {
  it("keeps each image once, whichever nodes and branches show it", () => {
    const saved = story(
      [
        blocksNode("a", [embeddedPicture(HALL), paragraph("Landing")]),
        blocksNode("b", [conditional(branch([], embeddedPicture(HALL), embeddedPicture(ATTIC)))]),
      ],
      [],
    );
    const shared = shareEmbeddedImages(saved);
    expect(shared.images.map(({ data }) => data)).toEqual([HALL, ATTIC]);
    const [hall, attic] = shared.images.map(({ id }) => id);
    expect(shared.nodes[0].data.content.children[0]).toEqual(picture(hall));
    expect(shared.nodes[1].data.content.children).toEqual([conditional(branch([], picture(hall), picture(attic)))]);
    expect(JSON.stringify(shared).split(HALL)).toHaveLength(2);
  });

  it("names images after the first node that shows them", () => {
    const shared = shareEmbeddedImages(
      story(
        [
          blocksNode("a", [embeddedPicture(HALL), embeddedPicture(ATTIC)], { name: "Landing" }),
          blocksNode("b", [embeddedPicture("data:image/png;base64,AAAA")]),
        ],
        [],
      ),
    );
    expect(names(shared)).toEqual(["Landing", "Landing 2", "Image"]);
    expect(shared.images[0]).not.toHaveProperty("file");
  });

  it("uses an image the story already has", () => {
    const shared = shareEmbeddedImages(story([blocksNode("a", [embeddedPicture(HALL)])], [], { images: [image("hall")] }));
    expect(shared.images).toEqual([image("hall")]);
    expect(shared.nodes[0].data.content.children).toEqual([picture("hall")]);
  });

  it("leaves a story with only shared and web images as it is", () => {
    const saved = story([blocksNode("a", [picture("hall"), embeddedPicture("https://example.com/a.png")])], [], {
      images: [image("hall")],
    });
    expect(shareEmbeddedImages(saved)).toBe(saved);
  });

  it("runs when a story loads", () => {
    expect(normalizeStory(story([blocksNode("a", [embeddedPicture(HALL)])], [])).images).toHaveLength(1);
  });
});

describe("mapNodeImages", () => {
  it("leaves a paragraph where a removed image was all there was", () => {
    const nodes = mapNodeImages(
      [blocksNode("a", [picture("hall")]), blocksNode("b", [conditional(branch([], picture("hall")))])],
      () => null,
    );
    expect(nodes.map((n) => n.data.content.children)).toEqual([
      [paragraph("")],
      [conditional(branch([], paragraph("")))],
    ]);
  });
});

describe("getImageUses", () => {
  const nodes = [
    blocksNode("a", [picture("hall"), picture("hall")]),
    blocksNode("b", [conditional(branch([], picture("hall")))]),
    node("c", "C"),
  ];

  it("lists each node once, in the story's order", () => {
    expect(getImageUses(nodes)).toEqual(new Map([["hall", ["a", "b"]]]));
  });

  it("tells used images from unused ones", () => {
    expect(getUsedImages(nodes, [image("attic"), image("hall")])).toEqual([image("hall")]);
  });
});

describe("fromImageDraft", () => {
  const images = [image("hall"), image("cave")];

  it("trims the name", () => {
    expect(fromImageDraft({ ...images[0], name: " Long hall " }, images)).toEqual({ image: { ...images[0], name: "Long hall" } });
  });

  it("refuses a blank name or another image's", () => {
    expect(fromImageDraft({ ...images[0], name: " " }, images)).toEqual({ error: "Image name cannot be empty." });
    expect(fromImageDraft({ ...images[0], name: images[1].name }, images)).toEqual({ error: "Another image already uses this name." });
  });
});

describe("getImageReference", () => {
  it("keeps the references earlier exports saved", () => {
    expect(getImageReference(image("hall"))).toBe("30-2159940025");
  });

  it("keeps them for images whose address was escaped", () => {
    expect(getImageReference(image("map", { data: `data:image/svg+xml,<svg id="a&b"/>` }))).toBe("54-3490857098");
  });

  it("tells images of the same size apart", () => {
    expect(getImageReference(image("hall"))).not.toBe(getImageReference(image("bath")));
  });
});

describe("addImageFiles", () => {
  it("names an image after its file, apart from the others", () => {
    const { added, ids } = addImageFiles([image("Hall")], [{ name: "Hall.png", data: ATTIC }]);
    expect(added).toEqual([{ id: ids[0], name: "Hall 2", file: "Hall.png", data: ATTIC }]);
  });

  it("uses the first copy of the same file", () => {
    const files = [
      { name: "copy.png", data: HALL },
      { name: "attic.png", data: ATTIC },
      { name: "attic copy.png", data: ATTIC },
    ];
    const { added, ids } = addImageFiles([image("hall")], files);
    expect(added).toHaveLength(1);
    expect(ids).toEqual(["hall", added[0].id, added[0].id]);
  });
});

describe("fitClipboardImages", () => {
  const clip = { nodes: [blocksNode("a", [picture("hall")])], paths: [] as [], images: [image("hall")], source: "here" };
  const shown = ({ nodes }: { nodes: Story["nodes"] }) => nodes[0].data.content.children;

  it("brings the images another story lacks, named apart", () => {
    const fitted = fitClipboardImages(clip, [image("other", { name: "hall" })], "elsewhere");
    expect(fitted.images).toEqual([image("hall", { name: "hall 2" })]);
    expect(shown(fitted)).toEqual([picture("hall")]);
  });

  it("adds nothing when pasting into the same story", () => {
    const fitted = fitClipboardImages(clip, [image("hall", { data: ATTIC })], "here");
    expect(fitted).toMatchObject({ nodes: clip.nodes, images: [] });
  });

  it("brings the copied image to a copy of the story that has replaced it", () => {
    const replaced = image("hall", { data: ATTIC });
    const fitted = fitClipboardImages(clip, [replaced], "elsewhere");
    expect(fitted.images).toEqual([{ ...image("hall"), id: expect.any(String), name: "hall 2" }]);
    expect(fitted.images[0].id).not.toBe(replaced.id);
    expect(shown(fitted)).toEqual([picture(fitted.images[0].id)]);
  });

  it("uses the story's own copy of the same image", () => {
    const fitted = fitClipboardImages(clip, [image("own", { data: HALL })], "elsewhere");
    expect(fitted.images).toEqual([]);
    expect(shown(fitted)).toEqual([picture("own")]);
  });

  it("shares images embedded in nodes copied from an earlier version", () => {
    const fitted = fitClipboardImages({ nodes: [blocksNode("a", [embeddedPicture(HALL)])], paths: [] }, [], "here");
    expect(fitted.images).toHaveLength(1);
    expect(shown(fitted)).toEqual([picture(fitted.images[0].id)]);
  });
});

describe("isIconTooLarge", () => {
  it("allows the longest URL Chromium shows as an icon", () => {
    const limit = 2 * 1024 * 1024;
    const start = "data:image/png;base64,";
    expect(isIconTooLarge(start + "A".repeat(limit - start.length))).toBe(false);
    expect(isIconTooLarge(start + "A".repeat(limit - start.length + 1))).toBe(true);
  });
});

describe("isIconStretched", () => {
  const svg = (attributes: string) => `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}><path d="M0 0"/></svg>`;
  const toBase64 = (text: string) => `data:image/svg+xml;base64,${Buffer.from(text).toString("base64")}`;

  it.each([
    [320, 180, true],
    [180, 320, true],
    [128, 128, false],
    [128, 126, false],
    [0, 0, false],
  ])("a picture of %d × %d: %p", (width, height, stretched) => {
    expect(isIconStretched(HALL, width, height)).toBe(stretched);
  });

  it("leaves out an SVG whose viewBox keeps its proportions", () => {
    const fitted = svg('width="160" height="90" viewBox="0 0 160 90"');
    expect(isIconStretched(toBase64(fitted), 160, 90)).toBe(false);
    expect(isIconStretched(`data:image/svg+xml,${encodeURIComponent(fitted)}`, 160, 90)).toBe(false);
    expect(isIconStretched(toBase64(svg('width="160" height="90"')), 160, 90)).toBe(true);
  });
});
