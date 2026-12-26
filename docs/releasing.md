# Releasing

Pushing a version tag runs `.github/workflows/release.yml`. It makes a draft GitHub release for the tag, with notes from [`.github/release-notes.md`](../.github/release-notes.md). `scripts/release-notes.ts` fills in `{{version}}` and puts the pull requests merged since the last release in place of `{{changes}}`, leaving out those from `chore/` and `docs/` branches. The workflow then builds the installers on each platform and uploads them to it:

| Platform | Installers |
| --- | --- |
| macOS, Apple Silicon (arm64) and Intel (x64) | `Sequill-<version>-<arch>.dmg` to install from, a `.zip` of each for updates |
| Windows (x64) | `Sequill-<version>.Setup.exe` and the Squirrel update files |
| Linux (x64) | `.deb` and `.rpm` |

Publish the draft by hand to make it public. Installed copies on macOS and Windows find published updates through update.electronjs.org within a few hours, download them in the background and offer to restart (see `src/updates.ts`). Drafts and prereleases are never offered. macOS builds are signed and notarised when the required Apple secrets are set (see [code signing](code-signing.md)); Windows builds are unsigned.

## Steps

1. Check that the automated checks on `main` pass and that it has everything the release should ship.
2. Using the npm version recorded in `package.json`, bump the version on a branch and merge it: `npm version minor --no-git-tag-version` (or `patch`, `major`), which changes `package.json` and `package-lock.json`. The About dialog and the installers read the version from there.
3. Tag the merged commit on `main` and push the tag:

   ```sh
   git checkout main && git pull
   git tag v1.1.0
   git push origin v1.1.0
   ```

   The workflow fails at once if the tag doesn't match `package.json`'s version.
4. When the workflow finishes, open the draft under Releases and check it:
   - every platform's installers are attached
   - **What's new** says what changed for people who use Sequill, not just pull request titles, and the rest of the notes are still true for this release
   - the [smoke test](smoke-test.md) passes on each platform, with the installers from the draft (all but its last section, which checks updates once the release is out)
5. Publish the release. The website's download buttons link to GitHub Releases. Check that **Deploy web** passes and that write.sequill.app's About shows the new version (see [web hosting](web-hosting.md)). Then run the smoke test's update checks.

If an installer build fails before publishing, fix it on `main`, delete the draft release and the tag (`git push --delete origin v1.1.0`), then tag again. Re-running the workflow on the same tag also works when the failure was a flake: the builds reuse the existing draft. A run for a tag whose release is already published stops before building, so nothing is added to a release people can already download.

If web deployment fails after publishing, redeploy the published tag via **Deploy web**; see [web hosting](web-hosting.md).

## Secrets

| Secret | Used for |
| --- | --- |
| `MACOS_CERTIFICATE` | The Developer ID Application certificate and its private key, exported as a `.p12` file and base64-encoded (`base64 -i certificate.p12 \| pbcopy`) |
| `MACOS_CERTIFICATE_PASSWORD` | The password the `.p12` was exported with |
| `APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_APP_PASSWORD`, `APPLE_TEAM_ID` | Signing and notarisation, see [code signing](code-signing.md) |
| `NETLIFY_AUTH_TOKEN`, `NETLIFY_WRITE_SITE_ID`, `NETLIFY_RUN_SITE_ID` | Deploying the web version, see [web hosting](web-hosting.md) |

`GITHUB_TOKEN` is the workflow's own token; it needs no secret.

Keep these as secrets of the `release` environment (**Settings › Environments › release**) with yourself as a required reviewer, so every release build and web deploy waits for your approval before it can read them. Protect version tags with a tag ruleset (**Settings › Rules › Rulesets**, targeting `v*`, restricting creations, updates and deletions) so only maintainers can start a release. Auto-updates install whatever is published, and Windows builds are unsigned, so these and two-factor sign-in guard every installed copy.
