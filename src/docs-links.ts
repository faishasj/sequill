/** The docs on the website, which the editor opens in the browser. Shared by the renderer and the main process. */

export const DOCS_URL = "https://sequill.app/docs/";

export const DOCS_PAGES = {
  home: "",
  styleHooks: "advanced/style-hooks/",
  scriptingApi: "reference/scripting-api/",
} as const;

export type DocsPage = keyof typeof DOCS_PAGES;

/** Whether `page` names a `DOCS_PAGES` entry, so the main process opens only the docs. */
export const isDocsPage = (page: unknown): page is DocsPage =>
  typeof page === "string" && Object.prototype.hasOwnProperty.call(DOCS_PAGES, page);

export const getDocsUrl = (page: DocsPage = "home"): string => DOCS_URL + DOCS_PAGES[page];
