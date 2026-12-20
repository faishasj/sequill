import fs from "fs";
import path from "path";
import { Compilation, WebpackError, sources, type Compiler, type Module } from "webpack";

import {
  LICENSES_FILE,
  type ThirdPartyLicense,
  getLicenseExpression,
  getLicenseFiles,
  getPackageDir,
  mergeLicenses,
} from "./src/third-party-licenses";

/** A file the app carries that isn't an npm package, with the file holding its licence. */
export interface LicensedFile {
  name: string;
  license: string;
  file: string;
}

interface ThirdPartyLicensesOptions {
  filename?: string;
  /** What else the bundle carries: fonts, models. */
  files?: LicensedFile[];
  packages?: string[];
}

/**
 * Packages with a release that has no licence file, with the licence from their repository (or,
 * for isarray 1.0.0, from its README).
 */
const LICENSE_TEXTS: Record<string, string> = {
  isarray: "assets/licenses/isarray.txt",
  slate: "assets/licenses/slate.txt",
  "slate-history": "assets/licenses/slate.txt",
  "slate-react": "assets/licenses/slate.txt",
};

const read = (file: string) => fs.readFileSync(file, "utf-8").trim();

/** Every source file a module was built from; a concatenated module holds several. */
const getResources = (module: Module): string[] => {
  const inner = (module as Module & { modules?: Module[] }).modules;
  if (inner) return inner.flatMap(getResources);
  const resource = (module as Module & { resource?: string }).resource;
  return resource ? [resource.split("?")[0]] : [];
};

const findPackage = (from: string, name: string): string | null => {
  for (let dir = from; ; dir = path.dirname(dir)) {
    const candidate = path.join(dir, "node_modules", name);
    if (fs.existsSync(path.join(candidate, "package.json"))) return candidate;
    if (path.dirname(dir) === dir) return null;
  }
};

/** UMD builds embed dependencies that webpack cannot see. */
const isUmd = (file: string) =>
  /\.[cm]?js$/.test(file) && /\bdefine\.amd\b/.test(fs.readFileSync(file, "utf-8"));

/** Adds everything a package depends on, type packages aside. */
const addDependencies = (found: Set<string>, dir: string) => {
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf-8"));
  for (const name of Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies })) {
    if (name.startsWith("@types/")) continue;
    const dependency = findPackage(dir, name)?.replace(/\\/g, "/");
    if (dependency && !found.has(dependency)) {
      found.add(dependency);
      addDependencies(found, dependency);
    }
  }
};

/** Generate licence lists from bundled dependencies. Fail if a licence is missing. */
export class ThirdPartyLicensesPlugin {
  constructor(private readonly options: ThirdPartyLicensesOptions = {}) {}

  apply(compiler: Compiler) {
    const name = ThirdPartyLicensesPlugin.name;
    compiler.hooks.thisCompilation.tap(name, (compilation) => {
      compilation.hooks.processAssets.tap(
        { name, stage: Compilation.PROCESS_ASSETS_STAGE_ADDITIONAL },
        () => {
          const packageDirs = new Set([getPackageDir(require.resolve("webpack/package.json")) as string]);
          const umdDirs = new Set<string>();
          for (const module of compilation.modules) {
            for (const resource of getResources(module)) {
              const dir = getPackageDir(resource);
              if (dir) packageDirs.add(dir);
              if (dir && isUmd(resource)) umdDirs.add(dir);
            }
          }
          umdDirs.forEach((dir) => addDependencies(packageDirs, dir));
          for (const name of this.options.packages ?? []) {
            const dir = findPackage(compiler.context, name);
            if (dir) packageDirs.add(dir.replace(/\\/g, "/"));
            else compilation.errors.push(new WebpackError(`${ThirdPartyLicensesPlugin.name}: ${name} isn't installed`));
          }
          const licenses: ThirdPartyLicense[] = [];
          for (const dir of packageDirs) {
            const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf-8"));
            const { licenses: licenseFiles, notices } = getLicenseFiles(fs.readdirSync(dir));
            const fallback = LICENSE_TEXTS[pkg.name];
            const license = licenseFiles.length
              ? licenseFiles.map((file) => read(path.join(dir, file))).join("\n\n")
              : fallback && read(path.join(compiler.context, fallback));
            if (!license) {
              compilation.errors.push(
                new WebpackError(`${name}: ${pkg.name} ships no licence file; add one to LICENSE_TEXTS`),
              );
              continue;
            }
            const text = [license, ...notices.map((file) => read(path.join(dir, file)))].join("\n\n");
            licenses.push({ name: pkg.name, version: pkg.version, license: getLicenseExpression(pkg), text });
          }
          for (const file of this.options.files ?? []) {
            licenses.push({
              name: file.name,
              license: file.license,
              text: read(path.join(compiler.context, file.file)),
            });
            compilation.fileDependencies.add(path.join(compiler.context, file.file));
          }
          compilation.emitAsset(
            this.options.filename ?? LICENSES_FILE,
            new sources.RawSource(JSON.stringify(mergeLicenses([licenses]))),
          );
        },
      );
    });
  }
}
