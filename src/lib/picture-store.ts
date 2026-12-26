import type { RunState, RunStory } from "./engine";
import type { RuntimeContent } from "./runtime";

/** Swaps embedded pictures for references in saves. Embedded via `.toString()`; no external references. */
export const createPictureStore = (story: RunStory) => {
  const urls: Record<string, string> = {};
  const ids: Record<string, string> = {};

  const getId = (url: string) => {
    let hash = 0;
    for (let i = 0; i < url.length; i++) hash = (Math.imul(hash, 31) + url.charCodeAt(i)) >>> 0;
    return url.length + "-" + hash;
  };

  const addPictures = (content: RuntimeContent) =>
    content.forEach((part) => {
      if (typeof part !== "string") {
        part.branches.forEach((b) => addPictures(b.content));
        return;
      }
      (part.match(/<img src="data:[^"]*"/g) || []).forEach((tag) => {
        const url = tag.slice(10, -1);
        if (ids[url]) return;
        ids[url] = getId(url);
        urls[ids[url]] = url;
      });
    });
  Object.keys(story.nodes).forEach((id) => addPictures(story.nodes[id].content));

  const convertHtml = (state: RunState, convert: (html: string) => string): RunState =>
    Object.assign({}, state, {
      outputLog: state.outputLog.map((entry) =>
        entry.type === "node-content" ? Object.assign({}, entry, { content: convert(entry.content) }) : entry,
      ),
      pending: state.pending && Object.assign({}, state.pending, { content: convert(state.pending.content) }),
    });

  return {
    pack: (state: RunState) =>
      convertHtml(state, (html) =>
        html.replace(/<img src="(data:[^"]*)"/g, (tag, url) =>
          ids[url] ? `<img src="sequill-picture:${ids[url]}"` : tag,
        ),
      ),
    unpack: (state: RunState) =>
      convertHtml(state, (html) =>
        html.replace(/<img src="sequill-picture:([^"]*)">/g, (_tag, id) =>
          urls[id] ? `<img src="${urls[id]}">` : "",
        ),
      ),
  };
};
