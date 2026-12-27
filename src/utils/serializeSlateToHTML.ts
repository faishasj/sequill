import { CustomElement, CustomText } from "@models";
import escapeHtml from "escape-html";
import { Text } from "slate";
import { isBranch } from "./withConditionals";

export interface SerializeOptions {
  /** Wraps each branch of a conditional, and the conditional in `.sq-conditional`; without it every branch's blocks are written in turn. */
  renderBranch?: (branch: CustomElement, index: number, html: string, conditional: CustomElement) => string;
  /** Writes tagged text and blocks with the neutral `sq-tagged` / `sq-tagged-block` classes instead of their tags, for prose drawn in the app's own DOM. */
  previewTags?: boolean;
  /** Gives the address of one of the story's images; without it only images on the web are written. */
  getImageUrl?: (id: string) => string | undefined;
}

/** Left is the default, written as nothing so stylesheets can set alignment. */
const alignStyle = (node: CustomElement) =>
  node.align && node.align !== "left" ? ` style="text-align:${escapeHtml(node.align)}"` : "";

const tagClass = (tags: string[] | undefined, previewClass: string, options: SerializeOptions) => {
  if (!tags?.length) return "";
  return ` class="${options.previewTags ? previewClass : escapeHtml(tags.join(" "))}"`;
};

const blockAttrs = (node: CustomElement, options: SerializeOptions) =>
  tagClass(node.tags, "sq-tagged-block", options) + alignStyle(node);

export const serializeSlateToHTML = (
  node: CustomText | CustomElement,
  options: SerializeOptions = {},
): string => {
  if (Text.isText(node)) {
    let string = escapeHtml(node.text).replace(/\n/g, "<br>");
    if (node.bold) {
      string = `<strong>${string}</strong>`;
    }
    if (node.code) {
      string = `<code>${string}</code>`;
    }
    if (node.italic) {
      string = `<em>${string}</em>`;
    }
    if (node.underline) {
      string = `<u>${string}</u>`;
    }
    if (node.strikethrough) {
      string = `<strike>${string}</strike>`;
    }
    if (node.tags?.length) {
      string = `<span${tagClass(node.tags, "sq-tagged", options)}>${string}</span>`;
    }
    return string;
  }

  const children = node.children
    .map((n, i) => {
      const html = serializeSlateToHTML(n, options);
      return node.type === "conditional" && isBranch(n) && options.renderBranch
        ? options.renderBranch(n, i, html, node)
        : html;
    })
    .join("");

  switch (node.type) {
    case "block-quote":
      return `<blockquote${blockAttrs(node, options)}><p>${children}</p></blockquote>`;
    case "bulleted-list":
      return `<ul${blockAttrs(node, options)}>${children}</ul>`;
    case "numbered-list":
      return `<ol${blockAttrs(node, options)}>${children}</ol>`;
    case "list-item":
      return `<li${blockAttrs(node, options)}>${children}</li>`;
    case "heading-one":
      return `<h1${blockAttrs(node, options)}>${children}</h1>`;
    case "heading-two":
      return `<h2${blockAttrs(node, options)}>${children}</h2>`;
    case "paragraph":
      return `<p${blockAttrs(node, options)}>${children}</p>`;
    case "image": {
      const url = node.image === undefined ? node.url : options.getImageUrl?.(node.image);
      return url ? `<img src="${escapeHtml(url)}">${children}</img>` : "";
    }
    case "conditional":
      return options.renderBranch ? `<div class="sq-conditional">${children}</div>` : children;
    case "link":
      return `<a class="link" data-choice="${escapeHtml(node.id ?? "")}">${children}</a>`;
    default:
      return children;
  }
};
