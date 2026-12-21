/** Loads before the editor bundle, blocking, so the page has its colour mode's background from the first paint. */
import { applyPageColorMode, readSavedColorMode } from "./page-appearance";

applyPageColorMode(readSavedColorMode());
