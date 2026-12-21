import imageExtensions from "image-extensions";
import isUrl from "is-url";
import { Transforms } from "slate";
import { CustomEditor, CustomElement } from "@models";
import { arrayBufferToString } from "./arrayBufferToString";

export const withImages = <T extends CustomEditor>(editor: T): T => {
  const { insertData, isVoid } = editor;

  editor.isVoid = (element: CustomElement) => {
    return element.type === "image" ? true : isVoid(element);
  };

  editor.insertData = (data: DataTransfer) => {
    const text = data.getData("text/plain");
    const { files } = data;

    if (files && files.length > 0) {
      for (const file of files) {
        const reader = new FileReader();
        const [mime] = file.type.split("/");

        if (mime === "image") {
          reader.addEventListener("load", () => {
            const url = arrayBufferToString(reader.result);
            insertImage(editor, url);
          });

          reader.readAsDataURL(file);
        }
      }
    } else if (isImageUrl(text)) {
      insertImage(editor, text);
    } else {
      insertData(data);
    }
  };

  return editor;
};

export const insertImage = (editor: CustomEditor, url: string) => {
  // Slate maps text nodes to the DOM by identity: a shared text puts the image's caret in the paragraph.
  const image: CustomElement = { type: "image", url, children: [{ text: "" }] };
  const paragraph: CustomElement = { type: "paragraph", children: [{ text: "" }] };
  Transforms.insertNodes(editor, [image, paragraph]);
};

const isImageUrl = (url: string) => {
  if (!url) return false;
  if (!isUrl(url)) return false;
  const ext = new URL(url).pathname.split(".").pop();
  return imageExtensions.includes(ext);
};
