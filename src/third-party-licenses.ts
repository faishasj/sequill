export interface ThirdPartyLicense {
  /** The npm package's name, or what a file the app carries is (a font, the meaning models). */
  name: string;
  /** The npm package's version; absent for files that aren't from npm. */
  version?: string;
  /** An SPDX expression, from the package's `license` field. */
  license: string;
  /** Its licence files and NOTICE, as it ships them. */
  text: string;
}

export const LICENSES_FILE = "licenses.json";

export const PRELOAD_LICENSES_FILE = "preload-licenses.json";

export const CHROMIUM_LICENSES_FILE = "LICENSES.chromium.html";

/** Innermost `node_modules` package directory, including scope; null outside `node_modules`. */
export const getPackageDir = (file: string): string | null => {
  const match = /^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(file.replace(/\\/g, "/"));
  return match ? match[1] : null;
};

const LICENSE_FILE = /^(licen[cs]e|copying)([-._].*)?$/i;
const NOTICE_FILE = /^notice([-._].*)?$/i;

/** Include all licence files and NOTICE; NOTICE alone is not a licence. */
export const getLicenseFiles = (files: string[]): { licenses: string[]; notices: string[] } => ({
  licenses: files.filter((file) => LICENSE_FILE.test(file)).sort(),
  notices: files.filter((file) => NOTICE_FILE.test(file)).sort(),
});

/** A package.json's licence as one SPDX expression, from `license` or the older `licenses` list. */
export const getLicenseExpression = (pkg: { license?: unknown; licenses?: unknown }): string => {
  const name = (entry: unknown) =>
    typeof entry === "string" ? entry : (entry as { type?: unknown } | null)?.type;
  const license = name(pkg.license);
  if (typeof license === "string" && license) return license;
  const names = (Array.isArray(pkg.licenses) ? pkg.licenses : []).map(name).filter((n) => typeof n === "string" && n);
  if (names.length === 0) return "UNKNOWN";
  return names.length === 1 ? (names[0] as string) : `(${names.join(" OR ")})`;
};

export const mergeLicenses = (lists: ThirdPartyLicense[][]): ThirdPartyLicense[] => {
  const byKey = new Map<string, ThirdPartyLicense>();
  for (const entry of lists.flat()) byKey.set(`${entry.name}@${entry.version ?? ""}`, entry);
  return [...byKey.values()].sort(
    (a, b) =>
      a.name.localeCompare(b.name, "en", { sensitivity: "base" }) ||
      (a.version ?? "").localeCompare(b.version ?? "", "en", { numeric: true }),
  );
};

export const isThirdPartyLicenses = (value: unknown): value is ThirdPartyLicense[] =>
  Array.isArray(value) &&
  value.every(
    (entry) =>
      typeof entry?.name === "string" &&
      typeof entry.license === "string" &&
      typeof entry.text === "string" &&
      (entry.version === undefined || typeof entry.version === "string"),
  );
