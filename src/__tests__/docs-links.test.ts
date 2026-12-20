import { DOCS_PAGES, DOCS_URL, getDocsUrl, isDocsPage } from "../docs-links";

describe("getDocsUrl", () => {
  it("opens the docs home by default", () => {
    expect(getDocsUrl()).toBe("https://sequill.app/docs/");
  });

  it("builds each page's URL under the docs", () => {
    expect(getDocsUrl("styleHooks")).toBe("https://sequill.app/docs/advanced/style-hooks/");
    expect(getDocsUrl("scriptingApi")).toBe("https://sequill.app/docs/reference/scripting-api/");
  });

  it("gives every page a relative path ending in a slash, as the site serves them", () => {
    for (const path of Object.values(DOCS_PAGES)) {
      expect(path).not.toMatch(/^\/|:/);
      if (path) expect(path).toMatch(/\/$/);
      expect(new URL(DOCS_URL + path).href).toBe(DOCS_URL + path);
    }
  });
});

describe("isDocsPage", () => {
  it("accepts the pages the editor links to", () => {
    for (const page of Object.keys(DOCS_PAGES)) expect(isDocsPage(page)).toBe(true);
  });

  it("rejects anything else, so the main process opens only the docs", () => {
    for (const page of ["", "https://example.com", "toString", "__proto__", "constructor", null, 1, {}]) {
      expect(isDocsPage(page)).toBe(false);
    }
  });
});
