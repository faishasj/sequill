import type { ForgeConfig } from '@electron-forge/shared-types';
import fs from 'fs';
import path from 'path';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { MakerZIP } from '@electron-forge/maker-zip';
import { MakerDMG } from '@electron-forge/maker-dmg';
import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerRpm, type MakerRpmConfigOptions } from '@electron-forge/maker-rpm';
import { PublisherGitHub } from '@electron-forge/publisher-github';
import { AutoUnpackNativesPlugin } from '@electron-forge/plugin-auto-unpack-natives';
import { WebpackPlugin } from '@electron-forge/plugin-webpack';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseV1Options, FuseVersion } from '@electron/fuses';

import { description, homepage, repository } from './package.json';
import { mainConfig } from './webpack.main.config';
import { rendererConfig } from './webpack.renderer.config';
import { preloadConfig } from './webpack.preload.config';
import { STORY_EXTENSION, STORY_TYPE_ID, STORY_TYPE_NAME } from './src/story-files';

const AUTHOR = "Faisha Surjatin <faisha@faisha.dev>";
const COPYRIGHT = `© ${new Date().getFullYear()} Faisha Surjatin`;

/** The Linux package summary is the first sentence of package.json's description. */
const linuxPackage = {
  description: description.split(". ")[0],
  productDescription: description,
  homepage,
  categories: ["Development" as const],
  icon: "./public/icon-dark.png",
};

/** Signing and notarization are optional on macOS. See docs/code-signing.md. */
const getMacSigning = (env: NodeJS.ProcessEnv): Pick<ForgeConfig["packagerConfig"], "osxSign" | "osxNotarize"> => {
  const { APPLE_SIGNING_IDENTITY, APPLE_ID, APPLE_APP_PASSWORD, APPLE_TEAM_ID } = env;
  if (!APPLE_SIGNING_IDENTITY) return {};
  return {
    // @electron/osx-sign's defaults: the hardened runtime, with Electron's entitlements. Packager
    // only warns when signing fails unless told otherwise, which would ship an unsigned app.
    osxSign: { identity: APPLE_SIGNING_IDENTITY, continueOnError: false },
    ...(APPLE_ID && APPLE_APP_PASSWORD && APPLE_TEAM_ID
      ? { osxNotarize: { appleId: APPLE_ID, appleIdPassword: APPLE_APP_PASSWORD, teamId: APPLE_TEAM_ID } }
      : {}),
  };
};

const [owner, name] = new URL(repository.url).pathname.replace(/^\/|\.git$/g, "").split("/");

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
    ...getMacSigning(process.env),
    icon: "./assets/icons/icon",
    appBundleId: "app.sequill.desktop",
    appCopyright: COPYRIGHT,
    appCategoryType: "public.app-category.productivity",
    // Lowercase, so the Linux packages install /usr/bin/sequill. On macOS it would also be the app's display name.
    ...(process.platform !== "darwin" && { executableName: "sequill" }),
    // Copied beside the app's own resources: macOS reads document.icns by name from Info.plist,
    // and Squirrel's install hook points Windows at document.ico (see `getWindowsAssociation`).
    extraResource: ["./assets/icons/document.icns", "./assets/icons/document.ico"],
    extendInfo: {
      CFBundleDocumentTypes: [
        {
          CFBundleTypeName: STORY_TYPE_NAME,
          CFBundleTypeRole: "Editor",
          CFBundleTypeIconFile: "document.icns",
          LSHandlerRank: "Owner",
          LSItemContentTypes: [STORY_TYPE_ID],
        },
      ],
      UTExportedTypeDeclarations: [
        {
          UTTypeIdentifier: STORY_TYPE_ID,
          UTTypeDescription: STORY_TYPE_NAME,
          UTTypeConformsTo: ["public.json"],
          UTTypeIconFile: "document.icns",
          UTTypeTagSpecification: { "public.filename-extension": [STORY_EXTENSION] },
        },
      ],
    },
  },
  rebuildConfig: {},
  hooks: {
    // macOS installers omit files beside Sequill.app; copy Chromium's licences into Resources.
    packageAfterExtract: async (_config, buildPath, _electronVersion, platform) => {
      if (platform !== 'darwin' && platform !== 'mas') return;
      const file = 'LICENSES.chromium.html';
      await fs.promises.copyFile(
        path.join(buildPath, file),
        path.join(buildPath, 'Electron.app', 'Contents', 'Resources', file),
      );
    },
  },
  makers: [
    new MakerSquirrel({ setupIcon: "./assets/icons/icon.ico" }),
    // The DMG is for people to install from; the ZIP is what auto-update downloads on macOS.
    new MakerDMG({ icon: "./assets/icons/icon.icns", format: "ULFO" }),
    new MakerZIP({}, ['darwin']),
    // electron-installer-redhat's own spec copies from a relative path, but rpm 4.20+ runs %install
    // in a subfolder of BUILD; this copy of it uses the absolute path. specTemplate isn't in its types.
    new MakerRpm({ options: { ...linuxPackage, specTemplate: "./assets/linux/rpm.spec.ejs" } as MakerRpmConfigOptions }),
    new MakerDeb({ options: { ...linuxPackage, maintainer: AUTHOR, section: "devel" } }),
  ],
  // `npm run publish` uploads the installers to a draft release for the version's tag, which stays
  // a draft until it's published by hand (see docs/releasing.md).
  publishers: [new PublisherGitHub({ repository: { owner, name }, draft: true, prerelease: false })],
  plugins: [
    new AutoUnpackNativesPlugin({}),
    new WebpackPlugin({
      mainConfig,
      devServer: {
        client: {
          overlay: {
            // Workaround: React Flow's node ResizeObserver re-measures within a
            // frame during NodeResizeControl drags, which Chromium reports as a
            // benign window error. Drop once @xyflow/react stops triggering it.
            // Serialised to the client via toString() — must be self-contained.
            runtimeErrors: (error: Error) =>
              !error.message.startsWith("ResizeObserver loop"),
          },
        },
      },
      renderer: {
        config: rendererConfig,
        entryPoints: [
          {
            html: './src/index.html',
            js: './src/renderer.ts',
            name: 'main_window',
            preload: {
              js: './src/preload.ts',
              config: preloadConfig,
            },
          },
        ],
      },
    }),
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
