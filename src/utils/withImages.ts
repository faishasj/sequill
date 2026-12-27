import imageExtensions from "image-extensions";
import isUrl from "is-url";
import { Transforms } from "slate";
import { CustomEditor, CustomElement, StoryImage } from "@models";
import type { ImageFile } from "../image-files";
import { arrayBufferToString } from "./arrayBufferToString";
import { getContentImages, isStoryImage, mapContentImages, remapImage } from "./images";

export const IMAGE_CLIPBOARD_TYPE = "application/x-sequill-images";

export interface ImageHandlers {
  getImages: (ids: string[]) => StoryImage[];
  insertFiles: (files: ImageFile[]) => void;
  addCopied: (images: StoryImage[], insert: (ids: Map<string, string>) => void) => void;
}

const readImageFile = (file: File): Promise<ImageFile> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve({ name: file.name, data: arrayBufferToString(reader.result) }));
    reader.addEventListener("error", () => reject(reader.error));
    reader.readAsDataURL(file);
  });

const parseCopiedImages = (text: string): StoryImage[] => {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? value.filter(isStoryImage) : [];
  } catch {
    return [];
  }
};

export const withImages = <T extends CustomEditor>(editor: T, handlers: ImageHandlers): T => {
  const { insertData, insertFragment, isVoid, setFragmentData } = editor;
  let pastedIds = new Map<string, string>();

  editor.isVoid = (element: CustomElement) => {
    return element.type === "image" ? true : isVoid(element);
  };

  editor.setFragmentData = (data, originEvent) => {
    setFragmentData(data, originEvent);
    const ids = getContentImages({ children: editor.getFragment() as CustomElement[] }).map(({ image }) => image);
    const images = handlers.getImages(ids);
    if (images.length) data.setData(IMAGE_CLIPBOARD_TYPE, JSON.stringify(images));
  };

  editor.insertFragment = (fragment, options) => {
    const { children } = mapContentImages({ children: fragment as CustomElement[] }, remapImage(pastedIds));
    insertFragment(children, options);
  };

  editor.insertData = (data: DataTransfer) => {
    const text = data.getData("text/plain");
    const { files } = data;

    if (files && files.length > 0) {
      const images = Array.from(files).filter((file) => file.type.startsWith("image/"));
      Promise.all(images.map(readImageFile)).then(handlers.insertFiles, (error) =>
        console.error("Couldn't read the image:", error),
      );
      return;
    }
    if (isImageUrl(text)) {
      insertImage(editor, { url: text });
      return;
    }
    const copied = parseCopiedImages(data.getData(IMAGE_CLIPBOARD_TYPE));
    if (!copied.length) {
      insertData(data);
      return;
    }
    handlers.addCopied(copied, (ids) => {
      pastedIds = ids;
      try {
        insertData(data);
      } finally {
        pastedIds = new Map();
      }
    });
  };

  return editor;
};

export const insertImage = (editor: CustomEditor, source: Pick<CustomElement, "image" | "url">) => {
  // Slate maps text nodes to the DOM by identity: a shared text puts the image's caret in the paragraph.
  const image: CustomElement = { type: "image", ...source, children: [{ text: "" }] };
  const paragraph: CustomElement = { type: "paragraph", children: [{ text: "" }] };
  Transforms.insertNodes(editor, [image, paragraph]);
};

const isImageUrl = (url: string) => {
  if (!url) return false;
  if (!isUrl(url)) return false;
  const ext = new URL(url).pathname.split(".").pop();
  return imageExtensions.includes(ext);
};
