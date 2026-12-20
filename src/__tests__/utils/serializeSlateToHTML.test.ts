import { serializeSlateToHTML } from "../../utils/serializeSlateToHTML";
import { CustomElement, CustomText } from "@models";

const text = (props: Partial<CustomText> & { text: string }): CustomText =>
  props as CustomText;

const el = (
  type: string,
  children: (CustomText | CustomElement)[],
  extra?: Partial<CustomElement>,
): CustomElement => ({ type, children, ...extra }) as CustomElement;

const para = (children: (CustomText | CustomElement)[]) =>
  el("paragraph", children);

describe("text nodes", () => {
  it("serialises plain text", () => {
    expect(serializeSlateToHTML(text({ text: "hello" }))).toBe("hello");
  });

  it("escapes HTML special characters", () => {
    expect(
      serializeSlateToHTML(text({ text: "<script>alert('xss')</script>" })),
    ).toBe("&lt;script&gt;alert(&#39;xss&#39;)&lt;/script&gt;");
    expect(serializeSlateToHTML(text({ text: "a & b" }))).toBe("a &amp; b");
  });

  it("wraps bold text in <strong>", () => {
    expect(serializeSlateToHTML(text({ text: "hi", bold: true }))).toBe(
      "<strong>hi</strong>",
    );
  });

  it("wraps italic text in <em>", () => {
    expect(serializeSlateToHTML(text({ text: "hi", italic: true }))).toBe(
      "<em>hi</em>",
    );
  });

  it("wraps underline text in <u>", () => {
    expect(serializeSlateToHTML(text({ text: "hi", underline: true }))).toBe(
      "<u>hi</u>",
    );
  });

  it("wraps strikethrough text in <strike>", () => {
    expect(
      serializeSlateToHTML(text({ text: "hi", strikethrough: true })),
    ).toBe("<strike>hi</strike>");
  });

  it("wraps code text in <code>", () => {
    expect(
      serializeSlateToHTML(text({ text: "const x = 1", code: true })),
    ).toBe("<code>const x = 1</code>");
  });

  it("converts newline characters to <br>", () => {
    expect(serializeSlateToHTML(text({ text: "line one\nline two" }))).toBe(
      "line one<br>line two",
    );
  });

  it("converts newlines within marked text to <br>", () => {
    expect(serializeSlateToHTML(text({ text: "a\nb", bold: true }))).toBe(
      "<strong>a<br>b</strong>",
    );
  });

  it("applies multiple marks: bold + italic", () => {
    const result = serializeSlateToHTML(
      text({ text: "hi", bold: true, italic: true }),
    );
    // Both <strong> and <em> must appear (order may vary)
    expect(result).toContain("<strong>");
    expect(result).toContain("<em>");
    expect(result).toContain("hi");
  });
});

describe("block elements", () => {
  it("wraps paragraph in <p>", () => {
    const node = para([text({ text: "hello" })]);
    expect(serializeSlateToHTML(node)).toBe(
      '<p>hello</p>',
    );
  });

  it.each(["center", "right", "justify"] as const)("writes %s alignment inline", (align) => {
    const node = el("paragraph", [text({ text: "aligned" })], { align });
    expect(serializeSlateToHTML(node)).toBe(`<p style="text-align:${align}">aligned</p>`);
  });

  it("escapes an alignment from a story file", () => {
    const node = el("paragraph", [text({ text: "x" })], { align: 'right"><img src=x onerror=alert(1)>' as "right" });
    expect(serializeSlateToHTML(node)).toBe('<p style="text-align:right&quot;&gt;&lt;img src=x onerror=alert(1)&gt;">x</p>');
  });

  it("writes no style for left alignment, so stylesheets can set it", () => {
    const node = el("paragraph", [text({ text: "left" })], { align: "left" });
    expect(serializeSlateToHTML(node)).toBe("<p>left</p>");
  });

  it("wraps heading-one in <h1>", () => {
    const node = el("heading-one", [text({ text: "Title" })]);
    expect(serializeSlateToHTML(node)).toBe(
      '<h1>Title</h1>',
    );
  });

  it("wraps heading-two in <h2>", () => {
    const node = el("heading-two", [text({ text: "Sub" })]);
    expect(serializeSlateToHTML(node)).toBe(
      '<h2>Sub</h2>',
    );
  });

  it("wraps block-quote in <blockquote><p>", () => {
    const node = el("block-quote", [text({ text: "quote" })]);
    expect(serializeSlateToHTML(node)).toBe(
      '<blockquote><p>quote</p></blockquote>',
    );
  });

  it("wraps bulleted-list in <ul>", () => {
    const node = el("bulleted-list", [
      el("list-item", [text({ text: "item" })]),
    ]);
    expect(serializeSlateToHTML(node)).toContain("<ul");
    expect(serializeSlateToHTML(node)).toContain("<li");
    expect(serializeSlateToHTML(node)).toContain("item");
  });

  it("wraps numbered-list in <ol>", () => {
    const node = el("numbered-list", [
      el("list-item", [text({ text: "one" })]),
    ]);
    expect(serializeSlateToHTML(node)).toContain("<ol");
  });

  it("wraps list-item in <li>", () => {
    const node = el("list-item", [text({ text: "item" })]);
    expect(serializeSlateToHTML(node)).toContain("<li");
    expect(serializeSlateToHTML(node)).toContain("item");
  });

  it("renders image with src attribute", () => {
    const node = el("image", [text({ text: "" })], {
      url: "https://example.com/img.png",
    });
    const result = serializeSlateToHTML(node);
    expect(result).toContain("<img");
    expect(result).toContain("https://example.com/img.png");
  });

  it("escapes an image URL", () => {
    const node = el("image", [text({ text: "" })], { url: 'x.png" onerror="alert(1)' });
    expect(serializeSlateToHTML(node)).toBe('<img src="x.png&quot; onerror=&quot;alert(1)"></img>');
  });

  it("falls through to children for unknown element types", () => {
    const node = el("unknown-type" as any, [text({ text: "raw" })]);
    expect(serializeSlateToHTML(node)).toBe("raw");
  });
});

describe("nested content", () => {
  it("serialises a paragraph containing bold + plain text", () => {
    const node = para([
      text({ text: "Hello ", bold: true }),
      text({ text: "world" }),
    ]);
    const result = serializeSlateToHTML(node);
    expect(result).toContain("<strong>Hello </strong>");
    expect(result).toContain("world");
  });

  it("serialises a CustomElement (root node with children array)", () => {
    const root = {
      children: [
        para([text({ text: "line one" })]),
        para([text({ text: "line two" })]),
      ],
    } as any;
    const result = serializeSlateToHTML(root);
    expect(result).toContain("line one");
    expect(result).toContain("line two");
  });
});

describe("links", () => {
  it("serialises a link as an anchor carrying its choice id, without an href", () => {
    const node = para([text({ text: "Go " }), el("link", [text({ text: "north", bold: true })], { id: "l1" })]);
    expect(serializeSlateToHTML(node)).toContain(
      '<a class="link" data-choice="l1"><strong>north</strong></a>',
    );
  });

  it("escapes the choice id", () => {
    const node = el("link", [text({ text: "x" })], { id: '"><b>' });
    expect(serializeSlateToHTML(node)).toContain('data-choice="&quot;&gt;&lt;b&gt;"');
  });
});

describe("conditionals", () => {
  const conditional = el("conditional", [
    el("branch", [para([text({ text: "A" })])], { conditions: [] }),
    el("branch", [para([text({ text: "B" })])], { conditions: [] }),
  ]);

  it("writes every branch's blocks in turn by default", () => {
    expect(serializeSlateToHTML(conditional)).toBe(
      '<p>A</p><p>B</p>',
    );
  });

  it("wraps each branch with renderBranch, given its index, inside a .sq-conditional frame", () => {
    const html = serializeSlateToHTML(conditional, {
      renderBranch: (_, index, inner) => `<div data-i="${index}">${inner}</div>`,
    });
    expect(html).toBe(
      '<div class="sq-conditional"><div data-i="0"><p>A</p></div><div data-i="1"><p>B</p></div></div>',
    );
  });
});

describe("tags", () => {
  it("wraps tagged text in a span carrying its tags, outside its marks", () => {
    expect(serializeSlateToHTML(text({ text: "boo", bold: true, tags: ["loud", "shake"] }))).toBe(
      '<span class="loud shake"><strong>boo</strong></span>',
    );
  });

  it("writes a tagged block's tags as its class, before its alignment", () => {
    const node = el("paragraph", [text({ text: "Dear Ada," })], { tags: ["letter"], align: "center" });
    expect(serializeSlateToHTML(node)).toBe('<p class="letter" style="text-align:center">Dear Ada,</p>');
  });

  it.each([
    ["heading-one", "h1"],
    ["heading-two", "h2"],
    ["list-item", "li"],
  ])("writes tags on a %s", (type, tag) => {
    expect(serializeSlateToHTML(el(type, [text({ text: "x" })], { tags: ["a"] }))).toBe(`<${tag} class="a">x</${tag}>`);
  });

  it("writes tags on a quote's own element", () => {
    expect(serializeSlateToHTML(el("block-quote", [text({ text: "x" })], { tags: ["a"] }))).toBe(
      '<blockquote class="a"><p>x</p></blockquote>',
    );
  });

  it("escapes tags", () => {
    expect(serializeSlateToHTML(text({ text: "x", tags: ['"><b>'] }))).toBe('<span class="&quot;&gt;&lt;b&gt;">x</span>');
  });

  it("writes nothing for an empty tag list", () => {
    expect(serializeSlateToHTML(para([text({ text: "x", tags: [] })]))).toBe("<p>x</p>");
  });

  it("writes neutral classes instead of the tags with previewTags", () => {
    const node = el("paragraph", [text({ text: "x", tags: ["MuiBox-root"] })], { tags: ["letter"] });
    expect(serializeSlateToHTML(node, { previewTags: true })).toBe(
      '<p class="sq-tagged-block"><span class="sq-tagged">x</span></p>',
    );
  });
});
