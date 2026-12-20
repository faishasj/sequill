import DOMPurify from "dompurify";
import escapeHtml from "escape-html";
import { serializeSlateToHTML, SerializeOptions } from "./serializeSlateToHTML";
import { highlightVariablesInHTML, ProseResolver } from "./highlightVariables";
import { getActionVariables } from "./getActionVariables";
import { getBranchLabel, NodeLabels } from "./getPathLabel";
import { CustomElement, CustomText, PATH_TYPE, Variable } from "@models";

/** Every branch of a conditional under its label, as `.sq-branch` blocks. */
const labelledBranches = (variables: Variable[], nodeLabels?: NodeLabels): SerializeOptions => {
  const readable = getActionVariables("enter", PATH_TYPE.TEXT, variables);
  return {
    renderBranch: (branch, index, html, conditional) => {
      const label = getBranchLabel(branch.conditions ?? [], index === 0, readable, conditional.random, nodeLabels)
        .map((p) => p.text)
        .join("");
      return `<div class="sq-branch"><div class="sq-branch-label">${escapeHtml(label)}</div>${html}</div>`;
    },
  };
};

export const generateNodePreview = (
  content: CustomElement | CustomText,
  options?: {
    oneLine?: boolean;
    /** Valid `{{…}}` names, rendered as variable chips; omit to leave placeholders as text. */
    resolveVariable?: ProseResolver;
    /** Story variables, to label conditional branches; omit to show the branches unlabelled. */
    variables?: Variable[];
    /** Node labels, for `visits[Cave]` in branch labels. */
    nodeLabels?: NodeLabels;
  },
) => {
  const config = {
    ALLOWED_TAGS: options?.oneLine
      ? ["strong", "em", "u", "code", "strike", "span", "div", "br", "a"]
      : [
          "p",
          "strong",
          "em",
          "u",
          "h1",
          "h2",
          "ul",
          "ol",
          "li",
          "blockquote",
          "code",
          "strike",
          "img",
          "span",
          "div",
          "br",
          "a",
        ],
    ALLOWED_ATTR: ["style", "src", "class"],
  };
  if (!content) return null;
  const element =
    options?.oneLine && !!(content as CustomElement).children?.length
      ? (content as CustomElement).children[0]
      : content;
  const html = serializeSlateToHTML(element, {
    ...(options?.variables ? labelledBranches(options.variables, options.nodeLabels) : {}),
    previewTags: true,
  });
  return {
    __html: DOMPurify.sanitize(
      options?.resolveVariable ? highlightVariablesInHTML(html, options.resolveVariable) : html,
      config,
    ),
  };
};
