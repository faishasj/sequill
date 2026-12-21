import type { ColorMode } from "../color-mode";
import { SPLASH_MS } from "../splash";

const SHOWN_KEY = "sequill:splashShown";
const SCENE = { width: 800, height: 600 };
const VERSION_SLOT = '<div id="version"></div>';

/** The splash markup shared with public/splash.html, with this build's version filled in. */
export const getSplashMarkup = (splashHtml: string, version: string): string => {
  const markup = splashHtml.match(/<!-- splash:start -->([\s\S]*)<!-- splash:end -->/)?.[1];
  if (!markup?.includes(VERSION_SLOT)) throw new Error("public/splash.html has no splash markup to share");
  return markup.replace(VERSION_SLOT, `<div id="version">v${version}</div>`);
};

/** Shows the splash on a tab's first load only, as desktop shows it once a launch. */
export const startSplash = (mode: ColorMode) => {
  try {
    if (sessionStorage.getItem(SHOWN_KEY)) return;
    sessionStorage.setItem(SHOWN_KEY, "1");
  } catch {
    return;
  }
  const page = document.documentElement;
  page.dataset.mode = mode;
  page.dataset.splash = "";
  const scale = Math.min(1, window.innerWidth / SCENE.width, window.innerHeight / SCENE.height);
  page.style.setProperty("--splash-scale", String(scale));
};

/** Removes the splash once the editor has drawn and the splash has shown for `SPLASH_MS`. */
export const hideSplash = () => {
  const splash = document.getElementById("splash");
  const root = document.getElementById("root");
  const page = document.documentElement;
  const remove = () => {
    splash?.remove();
    delete page.dataset.splash;
    delete page.dataset.mode;
    page.style.removeProperty("--splash-scale");
  };
  if (!splash || !root || !("splash" in page.dataset)) return remove();

  const whenDrawn = () => setTimeout(remove, Math.max(0, SPLASH_MS - performance.now()));
  if (root.childElementCount) return whenDrawn();
  const observer = new MutationObserver(() => {
    if (!root.childElementCount) return;
    observer.disconnect();
    requestAnimationFrame(whenDrawn);
  });
  observer.observe(root, { childList: true });
};
