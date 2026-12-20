# Hosting the web version

The web version consists of two Netlify sites deployed from published desktop release tags:

| Site | Purpose | Output |
| --- | --- | --- |
| write.sequill.app | Editor | `out/web` |
| run.sequill.app | Run frame | `out/run` |

The Run frame lives on its own origin so a story's script can't reach the editor's pages or storage, and so the editor's Content Security Policy can refuse inline and evaluated scripts. The editor posts the frame its document once the page has loaded (see `src/web/run/index.html`).

Each build writes its site's `_headers` file (`scripts/web.ts`, from `webpack.web.config.ts`): the editor's strict CSP with `frame-src` set to the run origin, the run page's CSP with `frame-ancestors` set to the editor's origin, and a year's cache for the editor's hashed scripts.

## Deploying

Publishing a stable GitHub release ([Releasing](releasing.md)) triggers `.github/workflows/deploy-web.yml`. The tag must match `package.json`'s version. The workflow builds both sites with `npm run build:web` and uploads them with the Netlify CLI, Run before the editor. Pushes to `main` and prereleases do not deploy to production.

Deployments run one at a time; a newer queued run can replace a pending one.

To retry a failed deploy or roll back, run **Deploy web** from Actions with a published, non-prerelease tag (`v1.2.0`).

Alternatively, select a previous deploy in each site's **Deploys** tab and choose **Publish deploy**. Restore both sites to the same release, Run first.

## Setting up the sites

For each site, in Netlify:

1. **Add new project › Deploy manually** with a placeholder folder. For a site already linked to the repository, disable automatic builds under **Site configuration › Build & deploy › Continuous deployment › Stop builds**.
2. Under **Domain management**, add the site's domain (`write.sequill.app` or `run.sequill.app`) and let Netlify issue its certificate.
3. Copy the site's **Project ID** from **Site configuration › Site details**.

Create a Netlify personal access token (**User settings › Applications › Personal access tokens**) and add these as secrets of the `release` environment (**Settings › Environments › release**, see [releasing](releasing.md#secrets)):

| Secret | Value |
| --- | --- |
| `NETLIFY_AUTH_TOKEN` | the personal access token |
| `NETLIFY_WRITE_SITE_ID` | write.sequill.app's Project ID |
| `NETLIFY_RUN_SITE_ID` | run.sequill.app's Project ID |

The workflow stops before building when any of them is missing. It runs the Netlify CLI locked in `.github/netlify-cli/`, taken from the workflow's own commit so older tags can be redeployed; update it there with the npm in `package.json`'s `packageManager`.

The Netlify configuration under `netlify/write/` and `netlify/run/` is for repository-built sites, such as previews of `main`, not production. Set the matching folder as the package directory and leave the base directory empty ([Netlify: monorepos](https://docs.netlify.com/configure-builds/monorepos/)).

## Origins

The defaults are `https://write.sequill.app` and `https://run.sequill.app`. For other domains, set `SEQUILL_EDITOR_ORIGIN` and `SEQUILL_RUN_ORIGIN` in the workflow environment (or Netlify environment for repository-built sites). Both builds must use the same origin pair for their CSP headers. Preview editors need their own Run site; browser story storage is isolated by editor origin.

## The meaning models

The editor fetches the meaning models from `/models/` on its own site. Netlify advises keeping deployed files under 10 MB, and the Large model is 24 MB ([Netlify support](https://answers.netlify.com/t/what-is-the-maximum-allowed-object-size/145182)). If it fails to upload or loads unreliably, host the models on object storage (such as Cloudflare R2) with CORS for the editor's origin, add that origin to the editor's `connect-src`, and point `readMeaningModel` in `src/web/web-api.ts` at it.

## Checking a build locally

`npm run build:web` builds both sites into `out/web` and `out/run`. `npm run start:web` serves the editor on http://localhost:3100 and the run page on http://localhost:3101, each with its site's headers.
