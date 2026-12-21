/**
 * @jest-environment jsdom
 */
import { COLOR_TOKENS } from "../../color-mode";
import { USER_DATA_KEY, applyPageColorMode, readSavedColorMode } from "../../web/page-appearance";

const setSystem = ({ dark = false, contrast = false } = {}) => {
  window.matchMedia = jest.fn((query: string) => ({ matches: query.includes("dark") ? dark : contrast }) as MediaQueryList);
};

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("style");
  setSystem();
});

describe("readSavedColorMode", () => {
  it("starts dark before any setting is saved, whatever the system asks for", () => {
    expect(readSavedColorMode()).toBe("dark");
  });

  it("reads the saved colour mode", () => {
    localStorage.setItem(USER_DATA_KEY, JSON.stringify({ colorMode: "light" }));
    expect(readSavedColorMode()).toBe("light");
  });

  it("follows the system for System", () => {
    localStorage.setItem(USER_DATA_KEY, JSON.stringify({ colorMode: "system" }));
    expect(readSavedColorMode()).toBe("light");
    setSystem({ dark: true });
    expect(readSavedColorMode()).toBe("dark");
    setSystem({ contrast: true });
    expect(readSavedColorMode()).toBe("high-contrast");
  });

  it.each(["{", "null", "42", JSON.stringify({ colorMode: "sepia" })])("starts dark when user data is %s", (saved) => {
    localStorage.setItem(USER_DATA_KEY, saved);
    expect(readSavedColorMode()).toBe("dark");
  });

  it("starts dark when localStorage can't be read", () => {
    const getItem = jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    expect(readSavedColorMode()).toBe("dark");
    getItem.mockRestore();
  });
});

describe("applyPageColorMode", () => {
  it("paints the page's canvas, text and theme colour", () => {
    document.head.innerHTML = '<meta name="theme-color" content="#000000">';
    applyPageColorMode("high-contrast");
    const { style } = document.documentElement;
    expect([style.backgroundColor, style.color]).toEqual(["rgb(0, 0, 0)", "rgb(255, 255, 255)"]);
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute("content")).toBe(
      COLOR_TOKENS["high-contrast"].chrome,
    );
  });
});
