/**
 * Builds or serves the web version (see webpack.web.config.ts):
 *
 *   npm run build:web   the editor in out/web and the Run frame's page in out/run
 *   npm run build:run   only the Run frame's page, for run.sequill.app's own site
 *   npm run start:web   both, on http://localhost:3100 and http://localhost:3101
 *
 * A build takes each site's origin from SEQUILL_EDITOR_ORIGIN and SEQUILL_RUN_ORIGIN when they're
 * set (as for a deploy preview), else write.sequill.app and run.sequill.app.
 */
import fs from "fs";
import path from "path";
import http from "http";
import webpack from "webpack";
import WebpackDevServer from "webpack-dev-server";
import {
  EDITOR_CACHING,
  RUN_OUT,
  RUN_SRC,
  WEB_ORIGINS,
  getEditorHeaders,
  getRunHeaders,
  getWebConfig,
  toNetlifyHeaders,
  type WebMode,
} from "../webpack.web.config";

const getOrigins = (mode: WebMode) => ({
  editor: process.env.SEQUILL_EDITOR_ORIGIN ?? WEB_ORIGINS[mode].editor,
  run: process.env.SEQUILL_RUN_ORIGIN ?? WEB_ORIGINS[mode].run,
});

const buildRun = () => {
  const origins = getOrigins("production");
  fs.rmSync(RUN_OUT, { recursive: true, force: true });
  fs.cpSync(RUN_SRC, RUN_OUT, { recursive: true });
  fs.writeFileSync(path.join(RUN_OUT, "_headers"), toNetlifyHeaders(getRunHeaders(origins.editor)));
};

const build = async () => {
  const origins = getOrigins("production");
  const config = getWebConfig("production", origins);
  const stats = await new Promise<webpack.Stats>((resolve, reject) =>
    webpack(config).run((error, result) => (error || !result ? reject(error) : resolve(result))),
  );
  if (stats.hasErrors()) {
    console.error(stats.toString({ all: false, errors: true }));
    process.exit(1);
  }
  fs.writeFileSync(
    path.join(config.output?.path as string, "_headers"),
    toNetlifyHeaders(getEditorHeaders(origins.run), EDITOR_CACHING),
  );
  buildRun();
  console.log(stats.toString({ colors: true, modules: false, assets: false }));
  console.log(`Built the editor in out/web and the Run frame in out/run.`);
};

const serveRun = (port: number, headers: Record<string, string>) =>
  http
    .createServer((request, response) => {
      const name = new URL(request.url ?? "/", "http://localhost").pathname.replace(/^\/+/, "") || "index.html";
      const file = path.join(RUN_SRC, name);
      if (!file.startsWith(RUN_SRC) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, { ...headers, "Content-Type": "text/html; charset=utf-8" });
      fs.createReadStream(file).pipe(response);
    })
    .listen(port);

const start = async () => {
  const origins = getOrigins("development");
  serveRun(Number(new URL(origins.run).port), getRunHeaders(origins.editor));
  const server = new WebpackDevServer(
    {
      port: Number(new URL(origins.editor).port),
      headers: getEditorHeaders(origins.run),
      hot: false,
      liveReload: true,
      // A function here would reach the client through eval, which the editor's CSP refuses.
      client: { overlay: { errors: true, warnings: false, runtimeErrors: false } },
    },
    webpack(getWebConfig("development", origins)),
  );
  await server.start();
  console.log(`Sequill on the web: ${origins.editor} (Run frame on ${origins.run})`);
};

const command = process.argv[2];
if (command === "build") build();
else if (command === "build-run") buildRun();
else if (command === "start") start();
else {
  console.error("Usage: scripts/web.ts build | build-run | start");
  process.exit(1);
}
