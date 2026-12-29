import { COMPARATOR, Story } from "@models";
import { getExportedLabel, getExportSummary } from "@utils";
import { minimalStory } from "../fixtures/stories";
import { blocksNode, image, picture, sound } from "../fixtures/storyBuilder";

describe("getExportSummary", () => {
  it("lists the icon, theme, custom CSS, script, typewriter and progress, each with its settings field", () => {
    expect(getExportSummary(minimalStory)).toEqual([
      { field: "icon", label: "Icon", value: "Sequill" },
      { field: "theme", label: "Theme", value: "Inkwell" },
      { field: "customCss", label: "Custom CSS", value: "" },
      { field: "script", label: "Script", value: "" },
      { field: "typewriter", label: "Typewriter", value: "off" },
      { field: "rememberProgress", label: "Progress", value: "remembered" },
    ]);
  });

  it("reads the story's settings", () => {
    const story: Story = {
      ...minimalStory,
      theme: "phosphor",
      customCss: "body {\n  color: red;\n}",
      script: 'sequill.define("heal", (hp) => hp + 1);',
      typewriter: true,
      rememberProgress: false,
    };
    expect(getExportSummary(story).map((row) => row.value)).toEqual([
      "Sequill",
      "Phosphor",
      "3 lines",
      "1 function",
      "on",
      "not remembered",
    ]);
  });

  it("lists the meaning model after the script only when a path matches by meaning", () => {
    const means = { variable: "response", comparator: COMPARATOR.MEANS, value: "grab the lamp" };
    const story: Story = {
      ...minimalStory,
      paths: [{ id: "p", source: "a", target: "b", data: { conditions: [means] } }],
    };
    expect(getExportSummary(story)[4]).toEqual({ field: "meaningModel", label: "Meaning model", value: "Small (8 MB)" });
    expect(getExportSummary({ ...story, meaningModel: "retired" })[4].value).toBe("Small (8 MB)");
    expect(getExportSummary({ ...story, meaningModel: "mdbr-leaf-mt" })[4].value).toBe("Large (24 MB)");
    expect(getExportSummary(minimalStory).map((row) => row.field)).not.toContain("meaningModel");
  });

  it("lists the sounds with their size only when the story has some", () => {
    const data = `data:audio/mpeg;base64,${"A".repeat(2_000_000)}`;
    const sounds = [sound("rain", { data }), sound("door", { data })];
    expect(getExportSummary({ ...minimalStory, sounds })[4]).toEqual({ field: "sounds", label: "Sounds", value: "2 (3 MB)" });
    expect(getExportSummary(minimalStory).map((row) => row.field)).not.toContain("sounds");
  });

  it("counts a sound whose data is missing from the story file as empty", () => {
    const data = `data:audio/mpeg;base64,${"A".repeat(2_000_000)}`;
    const sounds = [sound("rain", { data }), sound("door", { data: undefined })];
    expect(getExportSummary({ ...minimalStory, sounds })[4].value).toBe("2 (1.5 MB)");
  });

  it("lists the images that nodes use, before the sounds", () => {
    const data = `data:image/png;base64,${"A".repeat(36_000)}`;
    const story = {
      ...minimalStory,
      nodes: [blocksNode("a", [picture("hall"), picture("cave")]), blocksNode("b", [picture("hall")])],
      images: [image("hall", { data }), image("cave"), image("unused", { data })],
      sounds: [sound("rain")],
    };
    expect(getExportSummary(story).slice(4, 6)).toEqual([
      { field: "images", label: "Images", value: "2 (27 kB)" },
      { field: "sounds", label: "Sounds", value: "1 (1 kB)" },
    ]);
    expect(getExportSummary({ ...story, images: [image("unused")] }).map((row) => row.field)).not.toContain("images");
  });

  it("names the story's icon, counting it with the images", () => {
    const story: Story = {
      ...minimalStory,
      nodes: [blocksNode("a", [picture("hall")])],
      images: [image("hall"), image("cave")],
      icon: "cave",
    };
    const getRow = (s: Story, field: string) => getExportSummary(s).find((row) => row.field === field)?.value;
    expect(getRow(story, "icon")).toBe("cave");
    expect(getRow(story, "images")).toBe("2 (1 kB)");
    expect(getRow({ ...story, icon: "hall" }, "images")).toBe("1 (1 kB)");
  });

  it("lists the language last, by name, only when the story sets one", () => {
    expect(getExportSummary({ ...minimalStory, language: "fr" }).at(-1)).toEqual({
      field: "language",
      label: "Language",
      value: "French",
    });
    expect(getExportSummary(minimalStory).map((row) => row.field)).not.toContain("language");
  });

  it("shows the id of a theme this build doesn't have", () => {
    expect(getExportSummary({ ...minimalStory, theme: "retired" })[1].value).toBe("retired");
  });
});

describe("getExportedLabel", () => {
  const now = new Date("2026-11-29T12:00:00Z");
  const label = (iso: string) => getExportedLabel(iso, now, "en-US", "UTC");

  it("gives only the time for an export today", () => {
    expect(label("2026-11-29T10:58:00Z")).toBe("Exported at 10:58 AM");
  });

  it("adds the date for an earlier day, and the year for an earlier year", () => {
    expect(label("2026-11-28T22:58:00Z")).toBe("Exported Nov 28 at 10:58 PM");
    expect(label("2025-11-28T22:58:00Z")).toBe("Exported Nov 28, 2025 at 10:58 PM");
  });

  it("reads days in the given time zone", () => {
    expect(getExportedLabel("2026-11-29T10:58:00Z", now, "en-US", "Australia/Melbourne")).toBe(
      "Exported at 9:58 PM",
    );
  });

  it("says only Exported for a date it can't read", () => {
    expect(label("not a date")).toBe("Exported");
  });
});
