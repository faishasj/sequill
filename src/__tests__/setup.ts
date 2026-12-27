import "@testing-library/jest-dom";
import { setI18n } from "react-i18next";
import { i18n } from "@i18n";

// jsdom lacks TextDecoder and TextEncoder, which browsers have (the meaning model and react-router use them).
if (typeof globalThis.TextDecoder === "undefined") {
  globalThis.TextDecoder = jest.requireActual("util").TextDecoder;
}
if (typeof globalThis.TextEncoder === "undefined") {
  globalThis.TextEncoder = jest.requireActual("util").TextEncoder;
}

setI18n(i18n);

(global as any).window = {
  menuAPI: {
    updateUndoLabel: jest.fn(),
    updateRedoLabel: jest.fn(),
    onUndo: jest.fn().mockReturnValue(jest.fn()),
    onRedo: jest.fn().mockReturnValue(jest.fn()),
    onNew: jest.fn().mockReturnValue(jest.fn()),
    onOpen: jest.fn().mockReturnValue(jest.fn()),
    onOpenFile: jest.fn().mockReturnValue(jest.fn()),
    takeFileToOpen: jest.fn().mockResolvedValue(null),
    isSameFile: jest.fn().mockResolvedValue(false),
    giveBackFileToOpen: jest.fn(),
    onSave: jest.fn().mockReturnValue(jest.fn()),
    onSaveAs: jest.fn().mockReturnValue(jest.fn()),
    onOpenSettings: jest.fn().mockReturnValue(jest.fn()),
    onOpenLicenses: jest.fn().mockReturnValue(jest.fn()),
    onAbout: jest.fn().mockReturnValue(jest.fn()),
    getVersion: jest.fn().mockResolvedValue("1.0.0"),
    openLink: jest.fn(),
    logError: jest.fn(),
    getCrashNotice: jest.fn().mockResolvedValue(null),
    dismissCrashNotice: jest.fn(),
    reportProblem: jest.fn(),
    showCrashReports: jest.fn(),
    showAppMenu: jest.fn(),
    setColorMode: jest.fn(),
    setUiScale: jest.fn(),
    getLanguageInfo: jest.fn().mockResolvedValue({ locale: "en-US", systemLanguages: ["en-US"] }),
    setLocale: jest.fn(),
    fetchUserData: jest.fn().mockResolvedValue({}),
    saveUserData: jest.fn(),
    saveStory: jest.fn().mockResolvedValue(null),
    saveStoryAs: jest.fn().mockResolvedValue(null),
    autosaveStory: jest.fn().mockResolvedValue(null),
    autosaveStoryOnClose: jest.fn().mockReturnValue(null),
    readRecovery: jest.fn().mockResolvedValue(null),
    writeRecovery: jest.fn().mockResolvedValue(null),
    clearRecovery: jest.fn().mockResolvedValue(undefined),
    openStory: jest.fn().mockResolvedValue(null),
    openStoryByPath: jest.fn().mockResolvedValue(null),
    selectImageFile: jest.fn().mockResolvedValue(null),
    selectSoundFile: jest.fn().mockResolvedValue(null),
    readMeaningModel: jest.fn().mockResolvedValue(null),
    readThirdPartyLicenses: jest.fn().mockResolvedValue([]),
    openChromiumLicenses: jest.fn().mockResolvedValue(true),
    openDocs: jest.fn(),
  },
};
