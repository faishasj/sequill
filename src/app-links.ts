/** Sequill's own pages, which the About dialog opens in the browser. Shared by the renderer and the main process. */

export const APP_LINKS = {
  website: "https://sequill.app/",
  source: "https://github.com/faishasj/sequill",
} as const;

export type AppLink = keyof typeof APP_LINKS;

/** Whether `link` names an `APP_LINKS` entry, so the main process opens only these. */
export const isAppLink = (link: unknown): link is AppLink =>
  typeof link === "string" && Object.prototype.hasOwnProperty.call(APP_LINKS, link);
