/**
 * Install the web bridge before starting the editor; reject browsers without required storage and
 * locking APIs.
 */
import { isSupportedBrowser, showUnsupportedBrowser } from "./supported-browser";

if (isSupportedBrowser()) {
  // Eager imports defer execution until after the support check, not loading.
  void import(/* webpackMode: "eager" */ "./install-bridge").then(
    () => import(/* webpackMode: "eager" */ "../renderer"),
  );
} else {
  showUnsupportedBrowser();
}
