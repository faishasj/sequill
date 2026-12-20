import { DefinePlugin } from "webpack";
import CopyPlugin from "copy-webpack-plugin";
import ForkTsCheckerWebpackPlugin from "fork-ts-checker-webpack-plugin";

export const plugins = [
  // `SEQUILL_WEB` is false in desktop bundles; see src/platform.ts.
  new DefinePlugin({ BUILD_YEAR: JSON.stringify(new Date().getFullYear()), SEQUILL_WEB: "false" }),
  new ForkTsCheckerWebpackPlugin({
    logger: "webpack-infrastructure",
  }),
  new CopyPlugin({
    patterns: [
      { from: "public", to: "public" },
      {
        from: "node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-{400,600}-normal.woff2",
        to: "public/fonts/[name][ext]",
      },
    ],
  }),
];
