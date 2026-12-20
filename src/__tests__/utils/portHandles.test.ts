import {
  buttonHandleId,
  NEW_PATH_HANDLE,
  parseSourceHandle,
  pathHandleId,
} from "@utils";

describe("parseSourceHandle", () => {
  it("reads a path port back to its path", () => {
    expect(parseSourceHandle(pathHandleId("p-1"))).toEqual({ kind: "path", pathId: "p-1" });
  });

  it("reads a button port back to its button", () => {
    expect(parseSourceHandle(buttonHandleId("b-1"))).toEqual({ kind: "button", buttonId: "b-1" });
  });

  it("keeps ids that contain the separator intact", () => {
    expect(parseSourceHandle(pathHandleId("a:b"))).toEqual({ kind: "path", pathId: "a:b" });
  });

  it.each([NEW_PATH_HANDLE, null, undefined, "other"])(
    "treats %p as a new path",
    (handleId) => {
      expect(parseSourceHandle(handleId)).toEqual({ kind: "new" });
    },
  );
});
