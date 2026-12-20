# Upgrading Electron

Sequill tracks the newest Electron major. Electron ships a major about every eight weeks and patches only the newest three, so upgrade soon after each one.

## Steps

1. Read the major's section of Electron's [breaking changes](https://www.electronjs.org/docs/latest/breaking-changes) and search `src/index.ts`, `src/preload.ts` and `forge.config.ts` for the APIs it names.
2. Install the new version using the npm version recorded in `package.json`:

   ```sh
   npm install -D electron@latest
   ```

   If Electron Forge has an update, upgrade its packages together:

   ```sh
   npm install -D @electron-forge/cli@latest \
     @electron-forge/maker-deb@latest @electron-forge/maker-dmg@latest \
     @electron-forge/maker-rpm@latest @electron-forge/maker-squirrel@latest \
     @electron-forge/maker-zip@latest @electron-forge/plugin-auto-unpack-natives@latest \
     @electron-forge/plugin-fuses@latest @electron-forge/plugin-webpack@latest \
     @electron-forge/publisher-github@latest
   ```

   Update `@electron/fuses` too if it has an update:

   ```sh
   npm install -D @electron/fuses@latest
   ```

3. Run the checks: `npx tsc --noEmit`, `npm run lint` and `npm test`.
4. Run `npm start` and use the window, story, export and quit checks in the [release smoke test](smoke-test.md) that apply to a development build. Check that the splash gives way to the welcome screen. Also check that:
   - the Open, Save As and Export dialogs remember the last folder used
   - a story script runs in the Run tab, including when the run window is popped out
   - closing the window with unsaved changes asks for confirmation when autosave is off
5. Run `npm run package` and open the packaged app, since fuses and the ASAR archive only apply there. Run the full release smoke test before publishing a release.

## Build workarounds

Review these when upgrading Electron or its build tools.

- On Electron 45 and later, the dev server's live reload client needs `events`, which a sandboxed preload can no longer require. The window stayed blank after the splash in development, although packaged builds worked. [`webpack.preload.config.ts`](../webpack.preload.config.ts) disables the dev server for the preload. Check whether Electron Forge handles this when upgrading it.
- Webpack 5.114.0 produces a blank renderer without an error. [`package.json`](../package.json) pins Webpack to 5.113.0 via an override. Test whether the override is still needed when upgrading Webpack.
