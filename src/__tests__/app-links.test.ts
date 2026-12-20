import { APP_LINKS, isAppLink } from "../app-links";

describe("isAppLink", () => {
  it("accepts each link's name", () => {
    for (const link of Object.keys(APP_LINKS)) expect(isAppLink(link)).toBe(true);
  });

  it("refuses anything else, URLs and inherited names included", () => {
    expect(isAppLink(APP_LINKS.website)).toBe(false);
    expect(isAppLink("toString")).toBe(false);
    expect(isAppLink(undefined)).toBe(false);
  });

  it("links only to https pages", () => {
    for (const url of Object.values(APP_LINKS)) expect(new URL(url).protocol).toBe("https:");
  });
});
