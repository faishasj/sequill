export const IMAGE_MIME_TYPES: Readonly<Record<string, string>> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
};

export const IMAGE_EXTENSIONS = Object.keys(IMAGE_MIME_TYPES);

export interface ImageFile {
  name: string;
  /** `data:image/…` */
  data: string;
}

export const toImageFile = (fileName: string, base64: string): ImageFile => {
  const extension = fileName.slice(fileName.lastIndexOf(".") + 1).toLowerCase();
  return { name: fileName, data: `data:${IMAGE_MIME_TYPES[extension] ?? "image/png"};base64,${base64}` };
};

const DATA_URL = /^data:([^;,]*)([^,]*),/;

export const parseImageData = (data: string): { extension: string; content: string; base64: boolean } | null => {
  const match = DATA_URL.exec(data);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const known = IMAGE_EXTENSIONS.find((extension) => IMAGE_MIME_TYPES[extension] === mime);
  const base64 = /;base64$/i.test(match[2]);
  const content = data.slice(match[0].length);
  return {
    extension: known ?? (mime.split("/")[1]?.replace(/[^a-z0-9]/g, "") || "png"),
    content: base64 ? content : decodeText(content),
    base64,
  };
};

const decodeText = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

export const getImageBytes = (data: string): number => {
  const image = parseImageData(data);
  if (!image) return 0;
  if (!image.base64) return new TextEncoder().encode(image.content).length;
  const padding = image.content.endsWith("==") ? 2 : image.content.endsWith("=") ? 1 : 0;
  return (image.content.length * 3) / 4 - padding;
};
