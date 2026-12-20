import type { Configuration } from "webpack";
import CopyWebpackPlugin from "copy-webpack-plugin";

import { rules } from "./webpack.rules";
import { plugins } from "./webpack.plugins";
import { ThirdPartyLicensesPlugin } from "./webpack.licenses";

export const mainConfig: Configuration = {
  entry: "./src/index.ts",
  module: {
    rules,
  },
  plugins: [
    ...plugins,
    // The meaning models, read by the main process (`read-meaning-model`); the renderer never bundles them.
    new CopyWebpackPlugin({ patterns: [{ from: "assets/models/*.bin", to: "models/[name][ext]" }] }),
    new ThirdPartyLicensesPlugin({
      // Its runtime is the app; Chromium's licences are in LICENSES.chromium.html beside it.
      packages: ["electron"],
      files: [{ name: "Meaning models", license: "MIT AND Apache-2.0", file: "assets/models/LICENSE.txt" }],
    }),
  ],
  resolve: {
    extensions: [".js", ".ts", ".jsx", ".tsx", ".css", ".json"],
  },
};
