import { readFileSync } from "fs";
import { join } from "path";
import { FONT_COPYRIGHT, getFontNotice, OFL_TEXT } from "../../themes/fonts";

const readLicence = (file: string) =>
  readFileSync(join(__dirname, "../../themes/fonts", file), "utf8");

describe("font notices", () => {
  it.each([
    ["IBM Plex Mono", "ibm-plex-mono-OFL.txt"],
    ["Noto Sans", "noto-sans-OFL.txt"],
    ["Nunito", "nunito-OFL.txt"],
    ["Pixelify Sans", "pixelify-sans-OFL.txt"],
    ["Press Start 2P", "press-start-2p-OFL.txt"],
    ["Shippori Mincho", "shippori-mincho-OFL.txt"],
    ["VT323", "vt323-OFL.txt"],
  ])(
    "%s's copyright line and licence come from its OFL.txt",
    (family, file) => {
      const licence = readLicence(file);
      const start = licence.indexOf("This Font Software is licensed");
      expect(licence.slice(0, start).startsWith(FONT_COPYRIGHT[family])).toBe(
        true,
      );
      expect(licence.slice(start).trim()).toBe(OFL_TEXT);
    },
  );

  it("is one CSS comment with the copyright lines, then the licence", () => {
    const notice = getFontNotice(["VT323", "Nunito"]);
    expect(notice).toBe(
      `/*\n${FONT_COPYRIGHT.VT323}\n${FONT_COPYRIGHT.Nunito}\n\n${OFL_TEXT}\n*/`,
    );
    expect(notice.slice(2, -2)).not.toContain("*/");
  });
});
