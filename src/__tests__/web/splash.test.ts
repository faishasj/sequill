/**
 * @jest-environment jsdom
 */
import { SPLASH_MS } from "../../splash";
import { hideSplash, startSplash } from "../../web/splash";

const page = document.documentElement;
const splash = () => document.getElementById("splash");
const root = () => document.getElementById("root") as HTMLElement;
const flushObservers = () => Promise.resolve();

beforeEach(() => {
  jest.useFakeTimers();
  sessionStorage.clear();
  page.removeAttribute("data-splash");
  page.removeAttribute("data-mode");
  page.removeAttribute("style");
  document.body.innerHTML = '<div id="splash"></div><div id="root"></div>';
  Object.assign(window, { innerWidth: 390, innerHeight: 844 });
});

afterEach(() => jest.useRealTimers());

describe("startSplash", () => {
  it("shows the splash in the colour mode, scaled to fit the window", () => {
    startSplash("light");
    expect(page.dataset).toMatchObject({ splash: "", mode: "light" });
    expect(page.style.getPropertyValue("--splash-scale")).toBe(String(390 / 800));
  });

  it("shows it only on a tab's first load", () => {
    startSplash("dark");
    page.removeAttribute("data-splash");
    startSplash("dark");
    expect(page.dataset.splash).toBeUndefined();
  });

  it("skips it when sessionStorage can't be used", () => {
    const setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    startSplash("dark");
    expect(page.dataset.splash).toBeUndefined();
    setItem.mockRestore();
  });
});

describe("hideSplash", () => {
  it("removes a splash that isn't showing straight away", () => {
    hideSplash();
    expect(splash()).toBeNull();
  });

  it("keeps the splash until the editor has drawn and it has shown for its full time", async () => {
    startSplash("dark");
    hideSplash();
    jest.advanceTimersByTime(SPLASH_MS);
    expect(splash()).not.toBeNull();

    root().append(document.createElement("main"));
    await flushObservers();
    jest.advanceTimersByTime(100);
    expect(splash()).toBeNull();
    expect(page.dataset.splash).toBeUndefined();
    expect(page.dataset.mode).toBeUndefined();
    expect(page.style.getPropertyValue("--splash-scale")).toBe("");
  });

  it("waits out the rest of its time when the editor draws early", async () => {
    startSplash("dark");
    hideSplash();
    root().append(document.createElement("main"));
    await flushObservers();
    jest.advanceTimersByTime(SPLASH_MS - 100);
    expect(splash()).not.toBeNull();
    jest.advanceTimersByTime(200);
    expect(splash()).toBeNull();
  });
});
