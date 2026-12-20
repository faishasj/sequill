import { isAppFile, isExternalLink, isFrameDocument, isSamePage } from "../navigation";

describe("isExternalLink", () => {
  it("opens https pages in the browser", () => {
    expect(isExternalLink("https://sequill.app/docs/")).toBe(true);
  });

  it("refuses anything else", () => {
    expect(isExternalLink("http://example.com/")).toBe(false);
    expect(isExternalLink("file:///etc/passwd")).toBe(false);
    expect(isExternalLink("javascript:alert(1)")).toBe(false);
    expect(isExternalLink("smb://server/share")).toBe(false);
    expect(isExternalLink("not a url")).toBe(false);
  });
});

describe("isSamePage", () => {
  const app = "file:///Applications/Sequill.app/main_window/index.html#/edit/new";

  it("allows a reload or a change of route", () => {
    expect(isSamePage(app, app)).toBe(true);
    expect(isSamePage("file:///Applications/Sequill.app/main_window/index.html#/", app)).toBe(true);
    expect(isSamePage("http://localhost:3000/main_window", "http://localhost:3000/main_window#/")).toBe(true);
  });

  it("refuses another page", () => {
    expect(isSamePage("https://example.com/", app)).toBe(false);
    expect(isSamePage("file:///tmp/story.html", app)).toBe(false);
    expect(isSamePage("http://localhost:3000/other", "http://localhost:3000/main_window")).toBe(false);
    expect(isSamePage("not a url", app)).toBe(false);
  });
});

describe("isFrameDocument", () => {
  it("allows the documents the editor gives its frames", () => {
    expect(isFrameDocument("about:srcdoc")).toBe(true);
    expect(isFrameDocument("about:srcdoc#end")).toBe(true);
    expect(isFrameDocument("about:blank")).toBe(true);
  });

  it("refuses anything a story script could load instead", () => {
    expect(isFrameDocument("https://example.com/")).toBe(false);
    expect(isFrameDocument("file:///tmp/story.html")).toBe(false);
    expect(isFrameDocument("data:text/html,<p>hi</p>")).toBe(false);
    expect(isFrameDocument("javascript:alert(1)")).toBe(false);
    expect(isFrameDocument("about:config")).toBe(false);
    expect(isFrameDocument("not a url")).toBe(false);
  });
});

describe("isAppFile", () => {
  const root = "/opt/Sequill/resources/app.asar/.webpack";

  it("allows the app's own files", () => {
    expect(isAppFile(`file://${root}/renderer/main_window/index.html`, root, false)).toBe(true);
    expect(isAppFile(`file://${root}/renderer/assets/font.woff2`, root, false)).toBe(true);
    expect(isAppFile("file:///C:/Sequill/resources/app.asar/.webpack/main/public/splash.html", "C:\\Sequill\\resources\\app.asar\\.webpack", true)).toBe(true);
  });

  it("refuses files elsewhere on the computer", () => {
    expect(isAppFile("file:///home/reader/Pictures/photo.png", root, false)).toBe(false);
    expect(isAppFile(`file://${root}/../../secret.txt`, root, false)).toBe(false);
    expect(isAppFile(`file://${root}`, root, false)).toBe(false);
    expect(isAppFile("file:///D:/photo.png", "C:\\Sequill", true)).toBe(false);
  });

  it("refuses other computers' shares", () => {
    expect(isAppFile("file://attacker.example/share/x.png", root, false)).toBe(false);
    expect(isAppFile("file://attacker.example/share/x.png", "C:\\Sequill", true)).toBe(false);
    expect(isAppFile("file:////attacker.example/share/x.png", "C:\\Sequill", true)).toBe(false);
  });

  it("refuses what isn't a file URL", () => {
    expect(isAppFile("https://example.com/x.png", root, false)).toBe(false);
    expect(isAppFile("not a url", root, false)).toBe(false);
  });
});
