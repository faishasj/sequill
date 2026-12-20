import * as path from "path";
import { fileURLToPath } from "url";

/** Whether `url` is a web page the browser should open: only `https:`, never `file:` or `javascript:`. */
export const isExternalLink = (url: string): boolean => {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
};

export const isSamePage = (target: string, current: string): boolean => {
  try {
    const a = new URL(target);
    const b = new URL(current);
    a.hash = "";
    b.hash = "";
    return a.href === b.href;
  } catch {
    return false;
  }
};

/** Allow only the editor's `srcdoc` frame documents (`about:blank` and `about:srcdoc`). */
export const isFrameDocument = (url: string): boolean => {
  try {
    const { protocol, pathname } = new URL(url);
    return protocol === "about:" && (pathname === "srcdoc" || pathname === "blank");
  } catch {
    return false;
  }
};

/** Check whether a file URL resolves beneath the app directory. */
export const isAppFile = (url: string, root: string, windows = process.platform === "win32"): boolean => {
  const paths = windows ? path.win32 : path.posix;
  try {
    const relative = paths.relative(paths.resolve(root), paths.resolve(fileURLToPath(url, { windows })));
    return relative !== "" && relative.split(paths.sep)[0] !== ".." && !paths.isAbsolute(relative);
  } catch {
    return false;
  }
};
