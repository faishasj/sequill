import { readdirSync, readFileSync } from "fs";
import { join } from "path";

const root = join(__dirname, "../../..");

/**
 * The free set's names, read from its webfont's map: `pixelarticons upgrade` adds Pro icons
 * to `react/` and `svg/` but never rebuilds the font, so this lists the free set even after one.
 * Names are turned into components as the package does (`toPascalCase` in its `bin/upgrade.js`).
 */
const freeIcons = new Set(
  Object.keys(
    JSON.parse(
      readFileSync(join(root, "node_modules/pixelarticons/fonts/pixelart-icons-font.json"), "utf-8"),
    ) as Record<string, unknown>,
  ).map((name) => {
    const pascal = name
      .split("-")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join("");
    return /^\d/.test(pascal) ? `Icon${pascal}` : pascal;
  }),
);

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sources(file);
    return /\.tsx?$/.test(entry.name) ? [file] : [];
  });

const imports = sources(join(root, "src")).flatMap((file) =>
  [...readFileSync(file, "utf-8").matchAll(/pixelarticons\/react\/(\w+)\.js/g)].map((match) => ({
    file: file.slice(root.length + 1),
    icon: match[1],
  })),
);

describe("pixelarticons imports", () => {
  it("reads the free set", () => {
    expect(freeIcons.has("Search")).toBe(true);
    expect(freeIcons.has("PlaySolid")).toBe(false);
  });

  it("finds the app's imports", () => {
    expect(imports.length).toBeGreaterThan(0);
  });

  it("imports only free icons, so the app builds without a Pro licence key", () => {
    expect(imports.filter(({ icon }) => !freeIcons.has(icon))).toEqual([]);
  });
});
