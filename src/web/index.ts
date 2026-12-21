/**
 * Install the web bridge before starting the editor; reject browsers without required storage and
 * locking APIs.
 */
import { hideSplash } from "./splash";
import { isSupportedBrowser, showUnsupportedBrowser } from "./supported-browser";

hideSplash();

if (isSupportedBrowser()) {
  // Eager imports defer execution until after the support check, not loading.
  void import(/* webpackMode: "eager" */ "./install-bridge").then(
    () => import(/* webpackMode: "eager" */ "../renderer"),
  );
} else {
  showUnsupportedBrowser();
}
