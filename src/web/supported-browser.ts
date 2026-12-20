import { resolveLocale, t, i18n } from "@i18n";

/** Require IndexedDB and Web Locks; without locks, tabs could delete each other's unsaved work. */
export const isSupportedBrowser = (): boolean =>
  typeof indexedDB !== "undefined" && typeof navigator !== "undefined" && !!navigator.locks;

export const showUnsupportedBrowser = () => {
  void i18n.changeLanguage(resolveLocale("system", navigator.languages ?? []));
  const message = document.createElement("p");
  message.textContent = t("ui.unsupportedBrowser");
  Object.assign(message.style, { maxWidth: "36em", margin: "72px auto", padding: "0 24px", font: "14px/1.5 monospace" });
  document.getElementById("root")?.replaceChildren(message);
};
