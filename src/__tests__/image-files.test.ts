import { getImageBytes, parseImageData, toImageFile } from "../image-files";

describe("toImageFile", () => {
  it("names the type after the file's extension", () => {
    expect(toImageFile("Hall.JPG", "AAAA")).toEqual({ name: "Hall.JPG", data: "data:image/jpeg;base64,AAAA" });
    expect(toImageFile("map.svg", "AAAA").data).toBe("data:image/svg+xml;base64,AAAA");
  });
});

describe("parseImageData", () => {
  it.each([
    ["data:image/jpeg;base64,AAAA", { extension: "jpg", content: "AAAA", base64: true }],
    ["data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E", { extension: "svg", content: "<svg/>", base64: false }],
    ["data:image/svg+xml,<svg width='100%'/>", { extension: "svg", content: "<svg width='100%'/>", base64: false }],
    ["data:image/avif;base64,AAAA", { extension: "avif", content: "AAAA", base64: true }],
    ["data:image/png;base64,aGFsbA", { extension: "png", content: "aGFsbA==", base64: true }],
    ["data:image/png;base64,aGFs\n bA%3D%3D", { extension: "png", content: "aGFsbA==", base64: true }],
    ["data:image/png;base64,aGFsb", null],
    ["data:image/png;base64,aGF*", null],
    ["https://example.com/hall.png", null],
  ])("reads %s", (data, expected) => {
    expect(parseImageData(data)).toEqual(expected);
  });
});

describe("getImageBytes", () => {
  it("measures the file, not its encoding", () => {
    expect(getImageBytes(`data:image/png;base64,${Buffer.from("hall").toString("base64")}`)).toBe(4);
    expect(getImageBytes("data:image/svg+xml,%3Csvg%2F%3E")).toBe(6);
  });
});
