import { compileStory, ExportOptions } from "../../utils/compileStory";
import { getThemeCss, themes } from "../../themes";
import { FONT_COPYRIGHT, OFL_TEXT } from "../../themes/fonts";
import { buildRunStory } from "../../lib/engine";
import { demoStory, minimalStory } from "../fixtures/stories";
import { add, blocksNode, image, node, path, picture, playMusic, responseMeans, sound, story, textMeans } from "../fixtures/storyBuilder";
import { newComment, Story } from "@models";
import { SEQUILL_ICON } from "../../sequill-icon";

const compile = (
  story: Story,
  options: ExportOptions = { embedJs: false, embedCss: false },
) => compileStory(story, options);

describe("getHtml", () => {
  it("includes the story title in <title> and #title div", () => {
    const { html } = compile(minimalStory);
    expect(html).toContain("<title>Minimal</title>");
    expect(html).toContain('<div id="title">Minimal</div>');
  });

  it("includes the blurb in #blurb div", () => {
    const { html } = compile(minimalStory);
    expect(html).toContain('<div id="blurb">A minimal story.</div>');
  });

  it("writes the page in English with Restart unless the story says otherwise", () => {
    expect(compile(minimalStory).html).toContain('<html lang="en">');
    expect(compile(minimalStory).html).toContain('<button id="restart" type="button">Restart</button>');
  });

  it("writes the story's language, direction and Restart label", () => {
    const { html } = compile({ ...minimalStory, language: "ar", restartLabel: "إعادة & <من جديد>" });
    expect(html).toContain('<html lang="ar" dir="rtl">');
    expect(html).toContain('<button id="restart" type="button">إعادة &amp; &lt;من جديد&gt;</button>');
  });

  it("leaves #cursor empty for themes to draw the prompt in", () => {
    const { html } = compile(minimalStory);
    expect(html).toContain('<div id="cursor"></div>');
  });

  it("includes required DOM structure", () => {
    const { html } = compile(minimalStory);
    expect(html).toContain('id="output"');
    expect(html).toContain('id="input"');
    expect(html).toContain('id="textrow"');
    expect(html).toContain('id="buttons"');
    expect(html).toContain('id="text"');
  });
});

describe("getJs", () => {
  it("produces syntactically valid JavaScript", () => {
    expect(() => new Function(compile(demoStory).js)).not.toThrow();
  });

  it("embeds the story as built for the Run tab", () => {
    const { js } = compile(minimalStory);
    const embedded = JSON.stringify(buildRunStory(minimalStory)).replace(/</g, "\\u003c");
    expect(js).toContain(embedded);
  });

  it("escapes < in embedded story text so it can't close the script tag", () => {
    const s = story([node("a", "A")], [], { errorMessages: ["</script><b>hi</b>"] });
    const { js } = compile(s);
    expect(js).not.toContain("</script>");
    expect(js).toContain("\\u003c/script>");
  });

  it("compiles story text holding quotes", () => {
    const s = story([node("a", "A")], [], { title: 'The "Keep"', errorMessages: ['say "hi"'] });
    expect(() => new Function(compile(s).js)).not.toThrow();
  });

  it("needs no jQuery", () => {
    const { html, js } = compile(minimalStory, { embedJs: true, embedCss: true });
    expect(html).not.toContain("jquery");
    expect(js).toBeUndefined();
    expect(html).not.toMatch(/\$\(/);
  });

  it("saves progress under the start node's id, unless the story doesn't remember it", () => {
    const s = story([node("start-1", "A")], []);
    const meaning = `typeof window.sequillMeaningModel === "string" ? window.sequillMeaningModel : null`;
    const rest = `${meaning},\n  window.sequillSounds || null,\n  "sequill-muted:start-1"\n);`;
    expect(compile(s).js.endsWith(`"sequill:start-1",\n  ${rest}`)).toBe(true);
    expect(compile({ ...s, rememberProgress: false }).js.endsWith(`null,\n  ${rest}`)).toBe(true);
  });
});

describe("embedJs option", () => {
  it("embedJs=false: html references js/index.js and js is returned separately", () => {
    const { html, js } = compile(minimalStory, {
      embedJs: false,
      embedCss: false,
    });
    expect(html).toContain("<script src='js/index.js'></script>");
    expect(js).toBeDefined();
    expect(() => new Function(js)).not.toThrow();
  });

  it("embedJs=true: js is inlined in html and js field is undefined", () => {
    const { html, js } = compile(minimalStory, {
      embedJs: true,
      embedCss: false,
    });
    expect(html).toContain("<script>");
    expect(html).toContain(compile(minimalStory).js);
    expect(js).toBeUndefined();
  });

  it("embedJs=true: html does not reference js/index.js", () => {
    const { html } = compile(minimalStory, { embedJs: true, embedCss: false });
    expect(html).not.toContain("src='js/index.js'");
  });
});

describe("embedCss option", () => {
  const storyWithCss: Story = {
    ...minimalStory,
    customCss: "body { background: #000; }",
  };

  it("embedCss=false with customCss: html has <link> tag and css is returned separately", () => {
    const { html, css } = compile(storyWithCss, {
      embedJs: false,
      embedCss: false,
    });
    expect(html).toContain('<link rel="stylesheet" href="css/style.css">');
    expect(css).toBe("body { background: #000; }");
  });

  it("embedCss=true with customCss: css is inlined in html and css field is undefined", () => {
    const { html, css } = compile(storyWithCss, {
      embedJs: false,
      embedCss: true,
    });
    expect(html).toContain("body { background: #000; }");
    expect(css).toBeUndefined();
  });

  it("embedCss=true with customCss: html does not have <link> tag for style.css", () => {
    const { html } = compile(storyWithCss, { embedJs: false, embedCss: true });
    expect(html).not.toContain('<link rel="stylesheet" href="css/style.css">');
  });

  it("embedCss=false without customCss: css field is undefined and no style.css link", () => {
    const { html, css } = compile(minimalStory, {
      embedJs: false,
      embedCss: false,
    });
    expect(css).toBeUndefined();
    expect(html).not.toContain('<link rel="stylesheet" href="css/style.css">');
  });
});

describe("theme CSS", () => {
  it("embedCss=true: theme CSS is inlined as <style id=\"theme-css\">", () => {
    const { html } = compile(minimalStory, { embedJs: false, embedCss: true });
    expect(html).toContain('<style id="theme-css">');
  });

  it("embedCss=false: theme CSS is a <link> to css/theme.css, not inlined", () => {
    const { html } = compile(minimalStory, { embedJs: false, embedCss: false });
    expect(html).toContain('<link rel="stylesheet" href="css/theme.css">');
    expect(html).not.toContain('<style id="theme-css">');
  });

  it("embedCss=false: themeCss field contains the theme CSS string", () => {
    const { themeCss } = compile(minimalStory, {
      embedJs: false,
      embedCss: false,
    });
    expect(themeCss).toBeDefined();
    expect(themeCss.length).toBeGreaterThan(0);
  });

  it("embedCss=true: themeCss field is undefined", () => {
    const { themeCss } = compile(minimalStory, {
      embedJs: false,
      embedCss: true,
    });
    expect(themeCss).toBeUndefined();
  });

  it("uses the inkwell theme by default when no theme is set", () => {
    const storyWithoutTheme: Story = { ...minimalStory, theme: undefined };
    const { html } = compile(storyWithoutTheme, {
      embedJs: false,
      embedCss: true,
    });
    expect(html).toContain(getThemeCss("inkwell"));
  });

  it("uses the specified theme when set", () => {
    const phosphorStory: Story = { ...minimalStory, theme: "phosphor" };
    const { html, themeCss } = compile(phosphorStory, {
      embedJs: false,
      embedCss: true,
    });
    expect(html).toContain(getThemeCss("phosphor"));
    expect(themeCss).toBeUndefined();
  });

  it.each([
    ["HTML", true],
    ["ZIP", false],
  ])("%s export: No theme leaves out the theme stylesheet but keeps custom CSS", (_, embedCss) => {
    const unstyled: Story = { ...minimalStory, theme: "none", customCss: "body { color: red; }" };
    const { html, themeCss, css } = compile(unstyled, { embedJs: false, embedCss });
    expect(html).not.toContain("theme-css");
    expect(html).not.toContain("css/theme.css");
    expect(themeCss).toBeUndefined();
    expect(embedCss ? html : css).toContain("body { color: red; }");
  });

  it("embedCss=false: theme.css link appears before style.css link", () => {
    const storyWithCss: Story = {
      ...minimalStory,
      customCss: "body {}",
    };
    const { html } = compile(storyWithCss, { embedJs: false, embedCss: false });
    const themeIdx = html.indexOf('href="css/theme.css"');
    const styleIdx = html.indexOf('href="css/style.css"');
    expect(themeIdx).toBeGreaterThan(-1);
    expect(styleIdx).toBeGreaterThan(-1);
    expect(themeIdx).toBeLessThan(styleIdx);
  });

  it("embedCss=false: themeCss and css are both returned for story with customCss", () => {
    const storyWithCss: Story = {
      ...minimalStory,
      customCss: "body { color: red; }",
    };
    const { themeCss, css } = compile(storyWithCss, {
      embedJs: false,
      embedCss: false,
    });
    expect(themeCss).toBeDefined();
    expect(css).toBe("body { color: red; }");
  });
});

const getEmbeddedFonts = (css: string) =>
  [...css.matchAll(/@font-face \{[^}]*font-family: "([^"]+)";/g)].map((match) => match[1]);

const getComments = (css: string) =>
  [...css.matchAll(/\/\*([\s\S]*?)\*\//g)].map((match) => match[1]);

describe("font licences", () => {
  const fontThemes = themes.filter((theme) => getEmbeddedFonts(theme.css).length);

  it("covers every theme that embeds a font", () => {
    expect(fontThemes.map((theme) => theme.id).sort()).toEqual([
      "bitquest",
      "console",
      "gloam",
      "phosphor",
      "pocket",
      "rosewater",
      "spotlight",
    ]);
  });

  it.each(fontThemes.map((theme) => [theme.id]))(
    "%s carries each embedded font's copyright and the OFL, in the HTML file and in css/theme.css",
    (id) => {
      const story: Story = { ...minimalStory, theme: id };
      const { html } = compile(story, { embedJs: true, embedCss: true });
      const { themeCss } = compile(story, { embedJs: false, embedCss: false });
      for (const css of [html, themeCss ?? ""]) {
        const fonts = getEmbeddedFonts(css);
        expect(fonts.length).toBeGreaterThan(0);
        const notices = getComments(css).filter((comment) => comment.includes(OFL_TEXT));
        expect(notices).toHaveLength(1);
        for (const font of fonts) {
          expect(FONT_COPYRIGHT[font]).toBeDefined();
          expect(notices[0]).toContain(FONT_COPYRIGHT[font]);
        }
      }
    },
  );

  it("leaves the licence out of themes that embed no font", () => {
    const story: Story = { ...minimalStory, theme: "inkwell" };
    expect(compile(story, { embedJs: true, embedCss: true }).html).not.toContain(OFL_TEXT);
  });
});

describe("blurb rendering", () => {
  it("renders the blurb when present", () => {
    const { html } = compile(minimalStory);
    expect(html).toContain('<div id="blurb">A minimal story.</div>');
  });

  it("renders an empty blurb div when story has no blurb", () => {
    const storyWithoutBlurb: Story = { ...minimalStory, blurb: undefined };
    const { html } = compile(storyWithoutBlurb);
    expect(html).toContain('<div id="blurb"></div>');
    expect(html).not.toContain(">undefined<");
  });
});

describe("story script", () => {
  const scripted: Story = { ...minimalStory, script: 'sequill.define("roll", () => 4);' };

  it("embedJs=true: inlines the script in its own <script> after the player's", () => {
    const { html, script } = compile(scripted, { embedJs: true, embedCss: true });
    const tags = html.match(/<script>[\s\S]*?<\/script>/g);
    expect(tags).toHaveLength(2);
    expect(tags[0]).toContain("createScriptHost");
    expect(tags[1]).toContain('sequill.define("roll", () => 4);');
    expect(script).toBeUndefined();
  });

  it("embedJs=false: links js/script.js after js/index.js and returns the script", () => {
    const { html, script } = compile(scripted);
    expect(html.indexOf("js/index.js")).toBeLessThan(html.indexOf("js/script.js"));
    expect(script).toBe(scripted.script);
  });

  it("leaves the script out when it's blank", () => {
    const { html, script } = compile({ ...minimalStory, script: "  \n" });
    expect(html).not.toContain("js/script.js");
    expect(script).toBeUndefined();
  });

  it("escapes </script in an inline script so it can't close its tag", () => {
    const { html } = compile({ ...minimalStory, script: 'const end = "</script>";' }, { embedJs: true, embedCss: true });
    expect(html).toContain('const end = "<\\/script>";');
  });
});

describe("sounds", () => {
  const soundStory = story([node("a", "A", { onEnter: playMusic("rain") })], [], {
    sounds: [sound("rain"), sound("remote", { data: "https://example.com/a.mp3" })],
  });
  const data = `window.sequillSounds = {"rain":"${sound("rain").data}"};`;

  it("are left out of a story without any", () => {
    const files = compileStory(story([node("a", "A")], []), { embedJs: false, embedCss: false });
    expect(files.sounds).toBeUndefined();
    expect(files.html).not.toContain("sounds.js");
  });

  it("embedJs=false: go in js/sounds.js, linked before js/index.js and named nowhere else", () => {
    const files = compileStory(soundStory, { embedJs: false, embedCss: false });
    expect(files.html).toContain(`<script src='js/sounds.js'></script>\n    <script src='js/index.js'></script>`);
    expect(files.sounds).toBe(data);
    expect(files.js).not.toContain("data:audio/mpeg");
  });

  it("embedJs=true: go in the page before the player", () => {
    const files = compileStory(soundStory, { embedJs: true, embedCss: true });
    expect(files.sounds).toBeUndefined();
    expect(files.html.indexOf(data)).toBeGreaterThan(-1);
    expect(files.html.indexOf(data)).toBeLessThan(files.html.indexOf("createEngine:"));
  });
});

describe("icon", () => {
  const zip = { embedJs: false, embedCss: false };
  const page = { embedJs: true, embedCss: true };
  const hall = image("hall");
  const iconOf = (html: string) =>
    new RegExp('<link rel="icon" href="([^"]*)">').exec(html)[1];

  it("is Sequill's until the story has its own", () => {
    expect(iconOf(compileStory(minimalStory, page).html)).toBe(SEQUILL_ICON);
    const { html, images } = compileStory(minimalStory, zip);
    expect(iconOf(html)).toBe("images/sequill.png");
    expect(images).toEqual([{ path: "images/sequill.png", content: SEQUILL_ICON.split(",")[1], base64: true }]);
  });

  it("is the story's image, in the page or images/, and not part of the story it plays", () => {
    const s: Story = { ...minimalStory, images: [hall], icon: "hall" };
    const embedded = compileStory(s, page).html;
    expect(iconOf(embedded)).toBe(hall.data);
    expect(embedded.split(hall.data)).toHaveLength(2);
    const { html, js, images } = compileStory(s, zip);
    expect(iconOf(html)).toBe("images/hall.png");
    expect(images.map(({ path }) => path)).toEqual(["images/hall.png"]);
    expect(js).not.toContain("images/hall.png");
  });

  it("shares its file with a node that shows the same image", () => {
    const s = story([blocksNode("a", [picture("hall")])], [], { images: [hall], icon: "hall" });
    const { html, js, images } = compileStory(s, zip);
    expect(images).toHaveLength(1);
    expect(iconOf(html)).toBe("images/hall.png");
    expect(js).toContain('"images/hall.png"');
  });

  it("falls back to Sequill's when the image is missing or isn't embedded data", () => {
    const remote = image("hall", { data: "https://example.com/hall.png" });
    expect(iconOf(compileStory({ ...minimalStory, icon: "gone" }, page).html)).toBe(SEQUILL_ICON);
    expect(iconOf(compileStory({ ...minimalStory, images: [remote], icon: "hall" }, page).html)).toBe(SEQUILL_ICON);
  });

  it("escapes the image's data", () => {
    const quoted = image("hall", { data: 'data:image/svg+xml,<svg id="a"/>' });
    const { html } = compileStory({ ...minimalStory, images: [quoted], icon: "hall" }, page);
    expect(iconOf(html)).toBe("data:image/svg+xml,&lt;svg id=&quot;a&quot;/&gt;");
  });
});

describe("images", () => {
  const illustrated = story([blocksNode("a", [picture("hall")]), blocksNode("b", [picture("hall"), picture("map")])], [], {
    images: [
      image("hall", { name: "The hall" }),
      image("map", { name: "地図", data: "data:image/svg+xml,%3Csvg%2F%3E" }),
      image("unused"),
    ],
  });
  const count = (text: string, part: string) => text.split(part).length - 1;

  it("embedJs=true: go in the page once each, without those no node shows", () => {
    const files = compileStory(illustrated, { embedJs: true, embedCss: true });
    expect(files.images).toBeUndefined();
    expect(count(files.html, image("hall").data)).toBe(1);
    expect(files.html).not.toContain(image("unused").data);
  });

  it("embedJs=false: go in images/ as files named after them, linked from js/index.js", () => {
    const files = compileStory(illustrated, { embedJs: false, embedCss: false });
    const pictures = files.images.filter(({ path }) => path !== "images/sequill.png");
    expect(pictures).toEqual([
      { path: "images/the-hall.png", content: "aGFsbA==", base64: true },
      { path: "images/image.svg", content: "<svg/>", base64: false },
    ]);
    expect(files.js).not.toContain("data:image");
    pictures.forEach(({ path }) => expect(count(files.js, `"${path}"`)).toBe(1));
  });

  it("names files apart when image names come to the same", () => {
    const names = ["Hall!", "hall", "Hall 2"];
    const s = story([blocksNode("a", names.map(picture))], [], { images: names.map((name) => image(name)) });
    const paths = compileStory(s, { embedJs: false, embedCss: false }).images.map(({ path }) => path);
    expect(paths.slice(0, 3)).toEqual(["images/hall.png", "images/hall-2.png", "images/hall-2-2.png"]);
  });
});

describe("meaning model", () => {
  const meaningStory = story([node("a", "A"), node("b", "B")], [path("a", "b", [responseMeans("go north")])]);

  it("is left out when no condition matches by meaning", () => {
    const files = compileStory(story([node("a", "A")], []), { embedJs: false, embedCss: false }, "AAAA");
    expect(files.meaning).toBeUndefined();
    expect(files.html).not.toContain("meaning.js");
  });

  it("is carried when only an action matches by meaning", () => {
    const onEnter = add("hp", 1).map((group) => ({ ...group, conditions: [textMeans("mood", "happy")] }));
    const files = compileStory(story([node("a", "A", { onEnter })], []), { embedJs: false, embedCss: false }, "AAAA");
    expect(files.meaning).toContain(`window.sequillMeaningModel = "AAAA";`);
  });

  it("embedJs=false: links js/meaning.js before js/index.js and returns it with its licence", () => {
    const files = compileStory(meaningStory, { embedJs: false, embedCss: false }, "AAAA");
    expect(files.html).toContain(`<script src='js/meaning.js'></script>\n    <script src='js/index.js'></script>`);
    expect(files.meaning).toMatch(/^\/\*\npotion-base-8M by MinishLab[\s\S]*MIT License[\s\S]*\*\/\n/);
    expect(files.meaning.endsWith(`window.sequillMeaningModel = "AAAA";`)).toBe(true);
  });

  it("embedJs=true: inlines it in a <script> before the player's", () => {
    const files = compileStory(meaningStory, { embedJs: true, embedCss: true }, "AAAA");
    expect(files.meaning).toBeUndefined();
    const model = files.html.indexOf(`window.sequillMeaningModel = "AAAA";`);
    expect(model).toBeGreaterThan(0);
    expect(model).toBeLessThan(files.html.indexOf("const store = saveKey"));
  });

  it("carries the licence of the model the story picks", () => {
    const files = compileStory({ ...meaningStory, meaningModel: "mdbr-leaf-mt" }, { embedJs: false, embedCss: false }, "AAAA");
    expect(files.meaning).toMatch(/^\/\*\nmdbr-leaf-mt by MongoDB[\s\S]*Apache License[\s\S]*END OF TERMS AND CONDITIONS\n\*\/\n/);
    expect(files.meaning).not.toContain("*/\nwindow.sequillMeaningModel = \"AAAA\";\n*/");
  });
});

describe("comments", () => {
  it("are left out of every exported file", () => {
    const text = "TODO-comment-never-exported";
    const comment = { ...newComment(), text };
    const withComment: Story = { ...minimalStory, comments: [comment] };
    for (const embed of [true, false]) {
      const files = compile(withComment, { embedJs: embed, embedCss: embed });
      for (const content of Object.values(files)) {
        if (typeof content === "string") {
          expect(content).not.toContain(text);
          expect(content).not.toContain(comment.id);
        }
      }
    }
  });

  it("are left out of the run story", () => {
    const withComment: Story = { ...minimalStory, comments: [newComment()] };
    expect(buildRunStory(withComment)).toEqual(buildRunStory(minimalStory));
  });
});
