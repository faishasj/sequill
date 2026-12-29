import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { COLOR_MODES } from "../color-mode";

const ROOT = join(__dirname, "../..");
const COMPOSER_ICON = join(ROOT, "assets/icons/icon.icon");

const pngSize = (file: string) => {
  const png = readFileSync(file);
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
};

describe("app icon", () => {
  it.each(COLOR_MODES)("has window and Dock images in %s mode", (mode) => {
    expect(pngSize(join(ROOT, `public/icon-${mode}.png`))).toEqual([1024, 1024]);
    expect(pngSize(join(ROOT, `public/dock-${mode}.png`))).toEqual([1024, 1024]);
  });

  it("has every layer its Icon Composer file names", () => {
    const { groups } = JSON.parse(readFileSync(join(COMPOSER_ICON, "icon.json"), "utf8")) as {
      groups: { layers: { "image-name": string }[] }[];
    };
    const layers = groups.flatMap((group) => group.layers);
    expect(layers.length).toBeGreaterThan(0);
    for (const layer of layers) {
      expect(pngSize(join(COMPOSER_ICON, "Assets", layer["image-name"]))).toEqual([1024, 1024]);
    }
  });

  it("has the .icns and .ico that packaging looks for beside it", () => {
    expect(existsSync(join(ROOT, "assets/icons/icon.icns"))).toBe(true);
    expect(existsSync(join(ROOT, "assets/icons/icon.ico"))).toBe(true);
  });
});
