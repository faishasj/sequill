import {
  getCompileOptions,
  getExportFileName,
  getStoryFileName,
  getSuggestedFileName,
  getZipEntries,
  isExportFormat,
} from "../export-files";

describe("isExportFormat", () => {
  it("accepts html and zip only", () => {
    expect(isExportFormat("html")).toBe(true);
    expect(isExportFormat("zip")).toBe(true);
    expect(isExportFormat("pdf")).toBe(false);
    expect(isExportFormat(undefined)).toBe(false);
  });
});

describe("getCompileOptions", () => {
  it("embeds everything in an HTML file and nothing in a ZIP", () => {
    expect(getCompileOptions("html")).toEqual({ embedJs: true, embedCss: true });
    expect(getCompileOptions("zip")).toEqual({ embedJs: false, embedCss: false });
  });
});

describe("getZipEntries", () => {
  it("places every file, page first, then CSS, then scripts", () => {
    const files = { html: "<p>", js: "player", script: "story", themeCss: "theme", css: "custom", meaning: "model", sounds: "sounds" };
    expect(getZipEntries(files)).toEqual([
      { path: "index.html", content: "<p>" },
      { path: "css/theme.css", content: "theme" },
      { path: "css/style.css", content: "custom" },
      { path: "js/meaning.js", content: "model" },
      { path: "js/sounds.js", content: "sounds" },
      { path: "js/index.js", content: "player" },
      { path: "js/script.js", content: "story" },
    ]);
  });

  it("puts images last", () => {
    const image = { path: "images/hall.png", content: "aGFsbA==", base64: true };
    expect(getZipEntries({ html: "<p>", js: "player", images: [image] }).slice(-2)).toEqual([
      { path: "js/index.js", content: "player" },
      image,
    ]);
  });

  it("leaves out files the story doesn't have", () => {
    expect(getZipEntries({ html: "<p>", js: "player", themeCss: "theme" }).map((e) => e.path)).toEqual([
      "index.html",
      "css/theme.css",
      "js/index.js",
    ]);
  });
});

describe("getExportFileName", () => {
  it("names the file after the title", () => {
    expect(getExportFileName("The Lighthouse", "html")).toBe("The Lighthouse.html");
    expect(getExportFileName("The Lighthouse", "zip")).toBe("The Lighthouse.zip");
  });

  it("replaces characters file names can't hold, and names an untitled story", () => {
    expect(getExportFileName("Act 1/2: Fog?", "html")).toBe("Act 1-2- Fog-.html");
    expect(getExportFileName("  ", "zip")).toBe("Untitled story.zip");
  });
});

describe("getStoryFileName", () => {
  it("names a downloaded story after its title", () => {
    expect(getStoryFileName("The Lighthouse")).toBe("The Lighthouse.sequill");
    expect(getStoryFileName("Act 1/2: Fog?")).toBe("Act 1-2- Fog-.sequill");
    expect(getStoryFileName("")).toBe("Untitled story.sequill");
  });
});

describe("getSuggestedFileName", () => {
  it("names a story being saved after its title", () => {
    expect(getSuggestedFileName(JSON.stringify({ title: "Last Train to Harrow" }))).toBe("Last Train to Harrow.sequill");
  });

  it("falls back to the untitled name without a title it can read", () => {
    for (const json of ["{}", "null", '{"title":3}', '{"title":" "}', "not JSON"]) {
      expect(getSuggestedFileName(json)).toBe("Untitled story.sequill");
    }
  });
});
