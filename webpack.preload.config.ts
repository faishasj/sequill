import type { Configuration } from "webpack";

import { rendererConfig } from "./webpack.renderer.config";
import { plugins } from "./webpack.plugins";
import { ThirdPartyLicensesPlugin } from "./webpack.licenses";
import { PRELOAD_LICENSES_FILE } from "./src/third-party-licenses";

// Exclude live reload: Electron 45+ sandboxed preloads cannot require the client's `events` module.
export const preloadConfig: Configuration = {
  ...rendererConfig,
  // Use a separate licence list because the preload shares the renderer's output folder.
  plugins: [...plugins, new ThirdPartyLicensesPlugin({ filename: PRELOAD_LICENSES_FILE })],
  devServer: false,
};
