/**
 * @jest-environment jsdom
 */
import { isSupportedBrowser, showUnsupportedBrowser } from "../../web/supported-browser";

const setLocks = (value: unknown) => Object.defineProperty(navigator, "locks", { value, configurable: true });
const setIndexedDB = (value: unknown) => Object.defineProperty(globalThis, "indexedDB", { value, configurable: true, writable: true });

describe("supported browsers", () => {
  afterEach(() => {
    setLocks(undefined);
    setIndexedDB(undefined);
  });

  it("needs IndexedDB and Web Locks", () => {
    setLocks({});
    setIndexedDB({});
    expect(isSupportedBrowser()).toBe(true);
    setLocks(undefined);
    expect(isSupportedBrowser()).toBe(false);
    setLocks({});
    setIndexedDB(undefined);
    expect(isSupportedBrowser()).toBe(false);
  });

  it("says the browser is too old in place of the editor", () => {
    document.body.innerHTML = '<div id="root"><span>editor</span></div>';
    showUnsupportedBrowser();
    expect(document.getElementById("root")?.textContent).toMatch(/^Sequill needs a newer browser/);
  });
});
