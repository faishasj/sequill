import { createWebMenuAPI } from "./web-api";

// Imported before the editor, which reads the bridge as it loads.
window.menuAPI = createWebMenuAPI();

// Routes don't identify stories; reloads must return to Welcome to avoid clearing recovery.
if (window.location.hash && window.location.hash !== "#/") {
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}#/`);
}
