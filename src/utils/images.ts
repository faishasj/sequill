import { t } from "@i18n";
import escapeHtml from "escape-html";
import { CustomElement, CustomText, Node, Story, StoryImage } from "@models";
import { parseImageData, type ImageFile } from "../image-files";
import { SEQUILL_ICON } from "../sequill-icon";
import { getNodeLabel } from "./getNodeLabel";
import type { NodeClipboard } from "./cloneNodes";
import { getBaseName, getUniqueName } from "./uniqueName";

type Block = CustomElement | CustomText;

export const isStoryImage = (value: unknown): value is StoryImage => {
  const image = value as Partial<StoryImage> | null;
  return typeof image?.id === "string" && typeof image.name === "string" && typeof image.data === "string";
};

const emptyParagraph = (): CustomElement => ({ type: "paragraph", children: [{ text: "" }] });

export const mapContentImages = <T extends Block>(
  block: T,
  convert: (image: CustomElement) => CustomElement | null,
): T => {
  if (!("children" in block)) return block;
  let changed = false;
  const children = block.children.flatMap((child): Block[] => {
    const next = "children" in child && child.type === "image" ? convert(child) : mapContentImages(child, convert);
    if (next !== child) changed = true;
    return next ? [next] : [];
  });
  return changed ? { ...block, children: children.length ? children : [emptyParagraph()] } : block;
};

export const mapNodeImages = (nodes: Node[], convert: (image: CustomElement) => CustomElement | null): Node[] => {
  const next = nodes.map((node) => {
    const content = node.data?.content && mapContentImages(node.data.content, convert);
    return content === node.data?.content ? node : { ...node, data: { ...node.data, content } };
  });
  return next.some((node, i) => node !== nodes[i]) ? next : nodes;
};

export const getContentImages = (block: Block | undefined): CustomElement[] => {
  if (!block || !("children" in block)) return [];
  if (block.type === "image") return [block];
  return block.children.flatMap(getContentImages);
};

export const getImageUses = (nodes: Node[]): Map<string, string[]> => {
  const uses = new Map<string, string[]>();
  nodes.forEach((node) => {
    const ids = new Set(getContentImages(node.data.content).flatMap(({ image }) => (image ? [image] : [])));
    ids.forEach((id) => uses.set(id, [...(uses.get(id) ?? []), node.id]));
  });
  return uses;
};

export const getUsedImages = (nodes: Node[], images: StoryImage[] = []): StoryImage[] => {
  const uses = getImageUses(nodes);
  return images.filter(({ id }) => uses.has(id));
};

export const DEFAULT_ICON: StoryImage = { id: "sequill", name: "Sequill", data: SEQUILL_ICON };

export const getStoryIcon = ({ icon, images }: Pick<Story, "icon" | "images">): StoryImage => {
  const image = icon ? images?.find(({ id }) => id === icon) : undefined;
  return image && parseImageData(image.data) ? image : DEFAULT_ICON;
};

/** Chromium ignores an icon whose URL is longer than this. */
const MAX_ICON_URL_LENGTH = 2 * 1024 * 1024;

export const isIconTooLarge = (data: string): boolean => data.length > MAX_ICON_URL_LENGTH;

const MAX_ICON_STRETCH = 1.05;

/** Whether Chromium, which draws icons as squares, visibly distorts it. An SVG's `viewBox` keeps its proportions. */
export const isIconStretched = (data: string, width: number, height: number): boolean => {
  if (!width || !height || Math.max(width / height, height / width) <= MAX_ICON_STRETCH) return false;
  const image = parseImageData(data);
  if (image?.extension !== "svg") return true;
  return !/<svg\s[^>]*\bviewBox\s*=/.test(image.base64 ? atob(image.content) : image.content);
};

const getNewImageName = (base: string, images: StoryImage[]): string =>
  getUniqueName(base || t("images.image"), images.map(({ name }) => name));

export const newImage = ({ name: file, data }: ImageFile, images: StoryImage[]): StoryImage => ({
  id: crypto.randomUUID(),
  name: getNewImageName(getBaseName(file), images),
  file,
  data,
});

export const fromImageDraft = (draft: StoryImage, images: StoryImage[]): { image: StoryImage } | { error: string } => {
  const name = draft.name.trim();
  if (!name) return { error: t("images.nameEmpty") };
  if (images.some((image) => image.id !== draft.id && image.name === name)) return { error: t("images.nameTaken") };
  return { image: { ...draft, name } };
};

const references = new WeakMap<StoryImage, string>();

/** Readers' saves hold these, so exports of a story must keep giving the same data the same reference. */
export const getImageReference = (image: StoryImage): string => {
  let reference = references.get(image);
  if (!reference) {
    const data = escapeHtml(image.data);
    let hash = 0;
    for (let i = 0; i < data.length; i++) hash = (Math.imul(hash, 31) + data.charCodeAt(i)) >>> 0;
    reference = `${data.length}-${hash}`;
    references.set(image, reference);
  }
  return reference;
};

export const addImageFiles = (images: StoryImage[], files: ImageFile[]): { added: StoryImage[]; ids: string[] } => {
  const added: StoryImage[] = [];
  const ids = files.map((file) => {
    const all = [...images, ...added];
    const existing = all.find(({ data }) => data === file.data);
    if (existing) return existing.id;
    const image = newImage(file, all);
    added.push(image);
    return image.id;
  });
  return { added, ids };
};

export const shareEmbeddedImages = <T extends Pick<Story, "nodes" | "images">>(story: T): T => {
  const images = [...(story.images ?? [])];
  const ids = new Map(images.map(({ id, data }) => [data, id]));
  const nodes = story.nodes.flatMap((node) =>
    mapNodeImages([node], (element) => {
      const { url, ...image } = element;
      if (image.image || !url?.startsWith("data:")) return element;
      if (!ids.has(url)) {
        const label = getNodeLabel(node);
        const base = label === t("nodes.untitledNode") ? "" : label;
        const added = { id: crypto.randomUUID(), name: getNewImageName(base, images), data: url };
        images.push(added);
        ids.set(url, added.id);
      }
      return { ...image, image: ids.get(url) };
    }),
  );
  return nodes.some((node, i) => node !== story.nodes[i]) ? { ...story, nodes, images } : story;
};

export const mergeImages = (
  images: StoryImage[],
  copied: StoryImage[],
  isSameStory: boolean,
): { added: StoryImage[]; ids: Map<string, string> } => {
  const added: StoryImage[] = [];
  const ids = new Map<string, string>();
  copied.forEach((image) => {
    const all = [...images, ...added];
    const own = all.find(({ id }) => id === image.id);
    const existing =
      own && (isSameStory || own.data === image.data) ? own : all.find(({ data }) => data === image.data);
    const id = existing?.id ?? (own ? crypto.randomUUID() : image.id);
    if (!existing) added.push({ ...image, id, name: getNewImageName(image.name, all) });
    ids.set(image.id, id);
  });
  return { added, ids };
};

export const remapImage =
  (ids: Map<string, string>) =>
  (element: CustomElement): CustomElement => {
    const id = ids.get(element.image);
    return id && id !== element.image ? { ...element, image: id } : element;
  };

export const fitClipboardImages = (clip: NodeClipboard, images: StoryImage[], source: string): NodeClipboard => {
  const { added, ids } = mergeImages(images, clip.images ?? [], clip.source === source);
  const story = shareEmbeddedImages({
    nodes: mapNodeImages(clip.nodes, remapImage(ids)),
    images: [...images, ...added],
  });
  return { ...clip, nodes: story.nodes, images: story.images.slice(images.length) };
};
