/** Loads before the editor bundle, blocking, so the page has its colour mode's background or splash from the first paint. */
import { applyPageColorMode, readSavedColorMode } from "./page-appearance";
import { startSplash } from "./splash";

const mode = readSavedColorMode();
applyPageColorMode(mode);
startSplash(mode);
