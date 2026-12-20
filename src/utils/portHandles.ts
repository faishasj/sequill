export const NEW_PATH_HANDLE = "source";

export type SourceHandle =
  | { kind: "new" }
  | { kind: "path"; pathId: string }
  | { kind: "button"; buttonId: string };

export const pathHandleId = (pathId: string) => `path:${pathId}`;
export const buttonHandleId = (buttonId: string) => `button:${buttonId}`;

/** What a drag from a node's source handle should do; unknown or absent ids draw a new path. */
export const parseSourceHandle = (handleId?: string | null): SourceHandle => {
  if (handleId?.startsWith("path:")) return { kind: "path", pathId: handleId.slice(5) };
  if (handleId?.startsWith("button:")) return { kind: "button", buttonId: handleId.slice(7) };
  return { kind: "new" };
};
