import { createRoot } from "react-dom/client";
import { HashRouter, Route, Routes } from "react-router";
import React, { useEffect, useMemo, useRef } from "react";
import { GlobalStyles, ThemeProvider } from "@mui/material";
import { setI18n } from "react-i18next";

import { OpeningStory, Stage, StoryErrorBoundary } from "@features/story-editor";
import { MainMenu } from "@features/main-menu/components";
import { SettingsModal } from "@features/settings/components/settings-modal";
import { LicensesDialog } from "@features/licenses/components/licenses-dialog";
import { AboutDialog } from "@features/about/components/about-dialog";
import { ErrorBoundary } from "@features/crash/components";
import { AppBar } from "@ui";
import { floatScrollbars, watchErrors, watchSystemAppearance } from "@utils";
import { AppLocale, BASE_LOCALE, i18n, PSEUDO_LOCALE, resolveLocale, setLocale } from "@i18n";
import {
  normalizeUserData,
  selectColorMode,
  selectLanguage,
  selectLocale,
  selectSetLayout,
  selectSystemLanguages,
  selectUiScale,
  useStore,
} from "@store";
import { createAppTheme, tokenCssVariables } from "./app-theme";
import { IS_WEB } from "./platform";
import { useMenuShortcuts } from "./web/menu-shortcuts";

setI18n(i18n);

const App: React.FC = () => {
  const colorMode = useStore(selectColorMode);
  const uiScale = useStore(selectUiScale);
  const language = useStore(selectLanguage);
  const pseudoLocale = useStore((state) => state.layout.pseudoLocale);
  const locale = useStore(selectLocale);
  const systemLanguages = useStore(selectSystemLanguages);
  const setLayout = useStore(selectSetLayout);
  // Skip the initial language setting until user data has loaded.
  const languageLoaded = useRef(false);
  const theme = useMemo(() => createAppTheme(colorMode), [colorMode]);
  useMenuShortcuts(IS_WEB);

  useEffect(() => window.menuAPI.setColorMode(colorMode), [colorMode]);
  useEffect(() => window.menuAPI.setUiScale(uiScale), [uiScale]);

  useEffect(() => {
    if (!languageLoaded.current) {
      languageLoaded.current = true;
      return;
    }
    const next: AppLocale = pseudoLocale ? PSEUDO_LOCALE : resolveLocale(language, systemLanguages);
    setLocale(next);
    setLayout({ locale: next });
    window.menuAPI.setLocale(next);
  }, [language, pseudoLocale, systemLanguages, setLayout]);

  useEffect(() => {
    document.documentElement.lang = locale === PSEUDO_LOCALE ? "en" : locale;
  }, [locale]);

  useEffect(() => window.menuAPI.editorDrawn?.(), []);

  useEffect(() => floatScrollbars(document), []);

  useEffect(() => watchErrors(window, (error) => window.menuAPI.logError(error)), []);

  useEffect(
    () =>
      watchSystemAppearance(
        (query) => window.matchMedia(query),
        (systemAppearance) => setLayout({ systemAppearance }),
      ),
    [setLayout],
  );

  useEffect(
    () => window.menuAPI.onOpenSettings(() => setLayout({ settingsOpen: true })),
    [setLayout],
  );

  useEffect(
    () => window.menuAPI.onOpenLicenses(() => setLayout({ licensesOpen: true })),
    [setLayout],
  );
  useEffect(() => window.menuAPI.onAbout(() => setLayout({ aboutOpen: true })), [setLayout]);

  return (
    <ThemeProvider theme={theme}>
      <GlobalStyles
        styles={{
          ":root": tokenCssVariables(colorMode),
          body: { backgroundColor: "var(--sq-canvas)", color: "var(--sq-text)" },
        }}
      />
      <HashRouter>
        <AppBar />
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<MainMenu />} />
            <Route
              path="/edit/:storyId"
              element={
                <StoryErrorBoundary>
                  <Stage />
                </StoryErrorBoundary>
              }
            />
          </Routes>
          <OpeningStory />
          <SettingsModal />
          <LicensesDialog />
          <AboutDialog />
        </ErrorBoundary>
      </HashRouter>
    </ThemeProvider>
  );
};

/**
 * Load user data once; another read could overwrite in-flight changes. Invalid JSON uses defaults;
 * unreadable storage is initialised.
 */
const loadUserData = async () => {
  const { setUserData, userData: defaults } = useStore.getState();
  const [data, success] = await window.menuAPI.fetchUserData().catch((error): [null, boolean] => {
    console.error("Couldn't read the user data:", error);
    return [null, true];
  });
  if (!success) {
    await window.menuAPI.saveUserData(defaults);
  } else if (data) {
    // Migrate legacy string[] format to RecentFile[]
    if (data.recentFiles?.length > 0 && typeof data.recentFiles[0] === "string") {
      const now = new Date().toISOString();
      data.recentFiles = (data.recentFiles as unknown as string[]).map((filePath) => ({
        filePath,
        modifiedAt: now,
        createdAt: now,
      }));
      await window.menuAPI.saveUserData(data);
    }
    setUserData(normalizeUserData(data));
  }
};

const root = createRoot(document.getElementById("root"));

// Load locale and user data before the first render.
Promise.all([
  window.menuAPI
    .getLanguageInfo()
    .catch(() => ({ locale: BASE_LOCALE, systemLanguages: [...navigator.languages] })),
  loadUserData().catch((error) => console.error("Couldn't load the user data:", error)),
]).then(([{ locale, systemLanguages }]) => {
  setLocale(locale);
  useStore.getState().setLayout({ locale, systemLanguages });
  root.render(<App />);
});
