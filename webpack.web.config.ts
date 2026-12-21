import fs from "fs";
import path from "path";
import { DefinePlugin, type Configuration } from "webpack";
import CopyPlugin from "copy-webpack-plugin";
import HtmlWebpackPlugin from "html-webpack-plugin";

import { rendererAliases, themeFonts } from "./webpack.renderer.config";
import { ThirdPartyLicensesPlugin } from "./webpack.licenses";
import { version } from "./package.json";
import { getSplashMarkup } from "./src/web/splash";

/**
 * Serve editor and Run frame on separate origins so the editor CSP can forbid inline scripts and eval.
 * Built by scripts/web.ts.
 */

export type WebMode = "development" | "production";

/** Where each site is served. Netlify sets `URL` per site; these are the defaults. */
export const WEB_ORIGINS: Record<WebMode, { editor: string; run: string }> = {
  development: { editor: "http://localhost:3100", run: "http://localhost:3101" },
  production: { editor: "https://write.sequill.app", run: "https://run.sequill.app" },
};

export const WEB_OUT = path.resolve(__dirname, "out/web");
export const RUN_OUT = path.resolve(__dirname, "out/run");
export const RUN_SRC = path.resolve(__dirname, "src/web/run");

/** Editor CSP: prohibit inline scripts/eval; allow Emotion's inline styles and embedded images/fonts. */
export const getEditorCsp = (runOrigin: string) =>
  [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    `frame-src ${runOrigin}`,
    "worker-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; ");

/** Run CSP mirrors desktop story capabilities: no network loads; only the editor may frame it. */
export const getRunCsp = (editorOrigin: string) =>
  [
    "default-src 'none'",
    "script-src 'unsafe-inline' 'unsafe-eval'",
    "style-src 'unsafe-inline'",
    "img-src data:",
    "font-src data:",
    `frame-ancestors ${editorOrigin}`,
  ].join("; ");

const SECURITY_HEADERS = {
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

export const getEditorHeaders = (runOrigin: string): Record<string, string> => ({
  "Content-Security-Policy": getEditorCsp(runOrigin),
  ...SECURITY_HEADERS,
});

export const getRunHeaders = (editorOrigin: string): Record<string, string> => ({
  "Content-Security-Policy": getRunCsp(editorOrigin),
  ...SECURITY_HEADERS,
});

export const toNetlifyHeaders = (headers: Record<string, string>, extra = "") =>
  `/*\n${Object.entries(headers)
    .map(([name, value]) => `  ${name}: ${value}`)
    .join("\n")}\n${extra}`;

/** Hashed bundles never change; everything else is checked each time (Netlify answers with an ETag). */
export const EDITOR_CACHING = "/*.js\n  Cache-Control: public, max-age=31536000, immutable\n";

export const getWebConfig = (mode: WebMode, origins = WEB_ORIGINS[mode]): Configuration => ({
  mode,
  entry: { boot: "./src/web/boot.ts", sequill: "./src/web/index.ts" },
  output: {
    path: WEB_OUT,
    filename: "[name].[contenthash].js",
    assetModuleFilename: "assets/[name].[contenthash][ext]",
    publicPath: "/",
    clean: true,
  },
  // Never an eval source map: the editor's CSP refuses eval.
  devtool: "source-map",
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        exclude: /node_modules/,
        use: { loader: "ts-loader", options: { transpileOnly: true } },
      },
      { test: /\.css$/, use: ["style-loader", "css-loader"] },
    ],
  },
  resolve: {
    alias: rendererAliases,
    extensions: [".js", ".ts", ".jsx", ".tsx", ".css"],
  },
  plugins: [
    new DefinePlugin({
      BUILD_YEAR: JSON.stringify(new Date().getFullYear()),
      SEQUILL_WEB: "true",
      SEQUILL_VERSION: JSON.stringify(version),
      SEQUILL_RUN_ORIGIN: JSON.stringify(origins.run),
    }),
    new HtmlWebpackPlugin({
      template: "./src/web/index.html",
      inject: false,
      templateParameters: {
        splashCss: fs.readFileSync(path.resolve(__dirname, "public/splash.css"), "utf8"),
        splashMarkup: getSplashMarkup(fs.readFileSync(path.resolve(__dirname, "public/splash.html"), "utf8"), version),
      },
    }),
    new CopyPlugin({
      patterns: [
        { from: "assets/models/*.bin", to: "models/[name][ext]" },
        { from: "public/icon-dark.png", to: "icon.png" },
        { from: "public/icon-*.png", to: "[name][ext]" },
        {
          from: "node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-{400,600}-normal.woff2",
          to: "fonts/[name][ext]",
        },
      ],
    }),
    new ThirdPartyLicensesPlugin({
      files: [
        ...themeFonts,
        { name: "Meaning models", license: "MIT AND Apache-2.0", file: "assets/models/LICENSE.txt" },
      ],
    }),
  ],
  performance: { hints: false },
});
