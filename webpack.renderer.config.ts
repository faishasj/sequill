import type { Configuration } from "webpack";

import { rules } from "./webpack.rules";
import { plugins } from "./webpack.plugins";
import { type LicensedFile, ThirdPartyLicensesPlugin } from "./webpack.licenses";
import * as path from "path";

rules.push({
  test: /\.css$/,
  use: [{ loader: "style-loader" }, { loader: "css-loader" }],
});

/**
 * The fonts themes embed in story pages (`src/themes/fonts`). IBM Plex Mono isn't listed: the
 * editor's own copy from Fontsource is, under the same licence.
 */
export const themeFonts: LicensedFile[] = [
  ["Noto Sans", "noto-sans"],
  ["Nunito", "nunito"],
  ["Pixelify Sans", "pixelify-sans"],
  ["Press Start 2P", "press-start-2p"],
  ["Shippori Mincho", "shippori-mincho"],
  ["VT323", "vt323"],
].map(([name, file]) => ({ name, license: "OFL-1.1", file: `src/themes/fonts/${file}-OFL.txt` }));

/** The path aliases in `tsconfig.json`, shared with the web build. */
export const rendererAliases = {
  "@features": path.resolve(__dirname, "./src/features"),
  "@i18n": path.resolve(__dirname, "./src/i18n"),
  "@models": path.resolve(__dirname, "./src/models"),
  "@store": path.resolve(__dirname, "./src/store"),
  "@ui": path.resolve(__dirname, "./src/ui"),
  "@utils": path.resolve(__dirname, "./src/utils"),
};

export const rendererConfig: Configuration = {
  module: {
    rules,
  },
  plugins: [...plugins, new ThirdPartyLicensesPlugin({ files: themeFonts })],
  resolve: {
    alias: rendererAliases,
    extensions: [".js", ".ts", ".jsx", ".tsx", ".css"],
  },
};
