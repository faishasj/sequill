import {
  getLicenseExpression,
  getLicenseFiles,
  getPackageDir,
  isThirdPartyLicenses,
  mergeLicenses,
  ThirdPartyLicense,
} from "../third-party-licenses";

describe("getPackageDir", () => {
  it("finds the package a file belongs to", () => {
    expect(getPackageDir("/app/node_modules/react/cjs/react.production.min.js")).toBe("/app/node_modules/react");
  });

  it("keeps a scope with its name", () => {
    expect(getPackageDir("/app/node_modules/@mui/material/Button/Button.js")).toBe("/app/node_modules/@mui/material");
  });

  it("takes the innermost node_modules, for a nested copy", () => {
    expect(getPackageDir("/app/node_modules/jszip/node_modules/isarray/index.js")).toBe(
      "/app/node_modules/jszip/node_modules/isarray",
    );
  });

  it("reads Windows paths with forward slashes", () => {
    expect(getPackageDir("C:\\app\\node_modules\\@xyflow\\react\\dist\\umd\\index.js")).toBe(
      "C:/app/node_modules/@xyflow/react",
    );
  });

  it("is null outside node_modules", () => {
    expect(getPackageDir("/app/src/renderer.ts")).toBeNull();
  });
});

describe("getLicenseFiles", () => {
  it("picks licence files in any spelling, apart from the NOTICE", () => {
    expect(
      getLicenseFiles(["README.md", "NOTICE", "package.json", "license.md", "LICENSE-MPL", "LICENCE", "index.js"]),
    ).toEqual({ licenses: ["LICENCE", "LICENSE-MPL", "license.md"], notices: ["NOTICE"] });
  });

  it("takes COPYING and LICENSE-MIT", () => {
    expect(getLicenseFiles(["COPYING", "LICENSE-MIT"]).licenses).toEqual(["COPYING", "LICENSE-MIT"]);
  });

  it("never counts a NOTICE as a licence", () => {
    expect(getLicenseFiles(["NOTICE.md", "index.js"])).toEqual({ licenses: [], notices: ["NOTICE.md"] });
  });

  it("leaves files that only start like one", () => {
    expect(getLicenseFiles(["licensed.js", "notices.json", "LICENSE.txt"])).toEqual({
      licenses: ["LICENSE.txt"],
      notices: [],
    });
  });
});

describe("getLicenseExpression", () => {
  it("reads license", () => {
    expect(getLicenseExpression({ license: "(MIT OR GPL-3.0-or-later)" })).toBe("(MIT OR GPL-3.0-or-later)");
  });

  it("reads the older object and list forms", () => {
    expect(getLicenseExpression({ license: { type: "MIT" } })).toBe("MIT");
    expect(getLicenseExpression({ licenses: [{ type: "MIT" }] })).toBe("MIT");
    expect(getLicenseExpression({ licenses: [{ type: "MIT" }, "Apache-2.0"] })).toBe("(MIT OR Apache-2.0)");
  });

  it("is UNKNOWN without one", () => {
    expect(getLicenseExpression({})).toBe("UNKNOWN");
  });
});

const entry = (name: string, version?: string, text = `${name} licence`): ThirdPartyLicense => ({
  name,
  version,
  license: "MIT",
  text,
});

describe("mergeLicenses", () => {
  it("lists each package once, sorted by name whatever its case, then version", () => {
    const merged = mergeLicenses([
      [entry("webpack", "5.113.0"), entry("react-is", "18.3.1"), entry("VT323")],
      [entry("webpack", "5.113.0"), entry("react-is", "16.13.1"), entry("@mui/material", "5.15.20")],
    ]);
    expect(merged.map(({ name, version }) => `${name}@${version ?? ""}`)).toEqual([
      "@mui/material@5.15.20",
      "react-is@16.13.1",
      "react-is@18.3.1",
      "VT323@",
      "webpack@5.113.0",
    ]);
  });

  it("orders versions as numbers", () => {
    const merged = mergeLicenses([[entry("ms", "2.10.0"), entry("ms", "2.9.0")]]);
    expect(merged.map((e) => e.version)).toEqual(["2.9.0", "2.10.0"]);
  });
});

describe("isThirdPartyLicenses", () => {
  it("accepts what the build writes", () => {
    expect(isThirdPartyLicenses([entry("react", "18.3.1"), entry("VT323")])).toBe(true);
    expect(isThirdPartyLicenses([])).toBe(true);
  });

  it("refuses anything else", () => {
    expect(isThirdPartyLicenses({})).toBe(false);
    expect(isThirdPartyLicenses([{ name: "react" }])).toBe(false);
    expect(isThirdPartyLicenses([{ ...entry("react"), version: 18 }])).toBe(false);
    expect(isThirdPartyLicenses([null])).toBe(false);
  });
});
