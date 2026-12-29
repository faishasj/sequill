import { useTranslation } from "react-i18next";
import { t as translate } from "@i18n";
import { Fragment, createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from "react";
import isHotkey from "is-hotkey";
import {
  Editable,
  withReact,
  ReactEditor,
  useSelected,
  useFocused,
  useSlate,
  Slate,
  RenderElementProps,
  RenderLeafProps,
} from "slate-react";
import {
  Editor,
  Range,
  RangeRef,
  Transforms,
  createEditor,
  Element as SlateElement,
  Descendant,
  Node as SlateNode,
  Path,
  Point,
  Text as SlateText,
} from "slate";
import { withHistory } from "slate-history";
import {
  Box,
  Button,
  ButtonBase,
  Menu,
  Popover,
  PopoverActions,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  styled,
} from "@mui/material";
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  BranchIcon,
  BulletListIcon,
  Checkbox,
  CodeIcon,
  ImageIcon,
  ItalicIcon,
  LinkIcon,
  NodeKindIcon,
  NumberedListIcon,
  QuoteIcon,
  StrikethroughIcon,
  TagIcon,
  TagsInput,
  TrashIcon,
  UnderlineIcon,
  UnlinkIcon,
  SelectCaret,
  VariableMenuItem,
} from "@ui";

import "./text-editor.component.css";
import {
  CustomEditor,
  CustomElement,
  CustomElementAlign,
  CustomElementType,
  CustomTextMark,
  CustomElementAligns,
  CustomElementLists,
  Condition,
  StoryImage,
  Variable,
} from "@models";
import {
  TagHintRow,
  TagTarget,
  VARIABLE_CLASS,
  addBranch,
  addImageFiles,
  escapeBranch,
  getBranchLabel,
  getProseResolver,
  getSelectionTags,
  getStoryTags,
  getTagHintRows,
  getTextChangePoint,
  guardBranchStart,
  NodeLabels,
  insertConditional,
  insertImage,
  isBranch,
  isLinkActive,
  mergeImages,
  removeBranch,
  getMeaningTargets,
  setBranchConditions,
  setConditionalRandom,
  setSelectionTags,
  stepAcrossLinkEdge,
  toggleLink,
  variableDecorator,
  UndoHandlers,
  withConditionals,
  withImages,
  withLinks,
  withUndoHandlers,
} from "@utils";
import { useStore } from "@store";
import { selectClipboardSource, selectImageData, selectImages, selectNodeLabels, selectNodes, selectVariables } from "@features/story-editor/store";
import type { ImageFile } from "../../../../image-files";
import { useImagePicker } from "../../hooks/use-image-picker";
import { ImagePicker } from "../image-picker";
import {
  ConditionList,
  blankCondition,
  smallButtonSx,
} from "../tabs/inspector-card/inspector-card.component";
import { ConditionMeaningTests } from "../tabs/meaning-test/meaning-test.component";

const HOTKEYS: { [key: string]: CustomTextMark } = {
  "mod+b": "bold",
  "mod+i": "italic",
  "mod+u": "underline",
  "mod+`": "code",
  "mod+s": "strikethrough",
};

const BranchContext = createContext<{
  variables: Variable[];
  nodeLabels: NodeLabels;
  openBranch: (path: Path) => void;
}>({ variables: [], nodeLabels: {}, openBranch: () => undefined });

const addImagesWith = async (added: StoryImage[], undoName: string, insert: () => void) => {
  if (!added.length) {
    insert();
    return;
  }
  const { addImage, beginBatch, commitBatch } = useStore.getState();
  beginBatch(undoName);
  try {
    added.forEach(addImage);
    insert();
    // Slate reports its edits in a microtask.
    await Promise.resolve();
  } finally {
    commitBatch();
  }
};

const insertImageFiles = (editor: CustomEditor, files: ImageFile[]) => {
  const { added, ids } = addImageFiles(selectImages(useStore.getState()), files);
  void addImagesWith(added, translate("undo.insertImage"), () =>
    ids.forEach((image) => insertImage(editor, { image })),
  );
};

const isValidPoint = (editor: Editor, point: Point): boolean => {
  if (!SlateNode.has(editor, point.path)) return false;
  const node = SlateNode.get(editor, point.path);
  return SlateText.isText(node) && point.offset <= node.text.length;
};

export const TextEditor: React.FC<{
  initialValue: Descendant[];
  /** `mergeKey` is shared by the edits that the text's own history would undo together. */
  onChange?: (value: Descendant[], mergeKey: unknown) => void;
  /** Offered by the toolbar's Variable menu; omit to hide it. */
  variables?: Variable[];
  /** Offered by conditional text's conditions; omit to hide the Condition button. */
  conditionVariables?: Variable[];
  /** Replaces the text's own undo, so that undo continues past its edits. */
  onUndo?: () => void;
  /** Replaces the text's own redo. */
  onRedo?: () => void;
}> = ({ initialValue, onChange, variables, conditionVariables, onUndo, onRedo }) => {
  const { t } = useTranslation();
  const storyVariables = useStore(selectVariables);
  const nodeLabels = useStore(selectNodeLabels);
  const [openBranchPath, setOpenBranchPath] = useState<Path | null>(null);
  const renderElement = useCallback(
    (props: RenderElementProps) => <Element {...props} />,
    [],
  );
  const renderLeaf = useCallback(
    (props: RenderLeafProps) => <Leaf {...props} />,
    [],
  );
  const undoHandlers = useRef<UndoHandlers>({ onUndo, onRedo });
  useLayoutEffect(() => {
    undoHandlers.current = { onUndo, onRedo };
  }, [onUndo, onRedo]);
  const pickImage = useImagePicker();
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const editor = useMemo(() => {
    const withStoryImages: CustomEditor = withImages(withHistory(withReact(createEditor() as Editor)), {
      copyImages: (ids) => {
        const state = useStore.getState();
        return {
          images: selectImages(state).filter(({ id }) => ids.includes(id)),
          source: selectClipboardSource(state),
        };
      },
      insertFiles: (files) => {
        if (mounted.current) insertImageFiles(withStoryImages, files);
      },
      addCopied: ({ images, source }, insert) => {
        const state = useStore.getState();
        const { added, ids } = mergeImages(selectImages(state), images, source === selectClipboardSource(state));
        void addImagesWith(added, translate("undo.paste"), () => insert(ids));
      },
    });
    return withUndoHandlers(withConditionals(withLinks(withStoryImages)), undoHandlers);
  }, []);

  const branchContext = useMemo(
    () => ({ variables: conditionVariables ?? [], nodeLabels, openBranch: setOpenBranchPath }),
    [conditionVariables, nodeLabels],
  );

  const decorate = useMemo(
    () => variableDecorator(getProseResolver(storyVariables)),
    [storyVariables],
  );

  /** True while the editor takes content from outside, so that change isn't reported back as an edit. */
  const syncing = useRef(false);
  const handleChange = useCallback(
    (value: Descendant[]) => {
      if (!syncing.current) onChange?.(value, editor.history.undos[editor.history.undos.length - 1]);
    },
    [editor, onChange],
  );

  // On external content changes, such as undo, put a focused caret where the text changed, and discard
  // the old history, tracked ranges and branch paths.
  useLayoutEffect(() => {
    if (initialValue === editor.children || JSON.stringify(initialValue) === JSON.stringify(editor.children)) return;
    const { selection } = editor;
    const focused = ReactEditor.isFocused(editor as ReactEditor);
    const change = focused ? getTextChangePoint(editor.children, initialValue) : null;
    editor.children = initialValue;
    editor.selection = change
      ? { anchor: change, focus: change }
      : selection && [selection.anchor, selection.focus].every((point) => isValidPoint(editor, point))
        ? selection
        : focused
          ? Editor.range(editor, Editor.end(editor, []))
          : null;
    editor.history = { undos: [], redos: [] };
    for (const ref of [...Editor.rangeRefs(editor), ...Editor.pathRefs(editor), ...Editor.pointRefs(editor)]) {
      ref.unref();
    }
    setOpenBranchPath(null);
    syncing.current = true;
    editor.onChange();
    syncing.current = false;
  }, [editor, initialValue]);

  const handleAddImage = useCallback(async () => {
    const file = await pickImage();
    if (file && mounted.current) insertImageFiles(editor, [file]);
  }, [editor, pickImage]);

  return (
    <Box
      sx={{
        flex: 1,
        minHeight: "0px",
        display: "flex",
        flexDirection: "column",
        border: 1,
        borderColor: "divider",
        backgroundColor: "tokens.input",
      }}
    >
      <BranchContext.Provider value={branchContext}>
      <Slate editor={editor} onChange={handleChange} initialValue={initialValue}>
        <Box
          role="toolbar"
          aria-label={t("textEditor.formatting")}
          sx={{
            minHeight: "30px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "2px",
            padding: "4px",
            boxSizing: "border-box",
            borderBottom: 1,
            borderColor: "divider",
            backgroundColor: "tokens.raised",
          }}
        >
          <MarkButton format="bold" label={t("textEditor.bold")} icon={<BoldIcon />} />
          <MarkButton format="italic" label={t("textEditor.italic")} icon={<ItalicIcon />} />
          <MarkButton format="underline" label={t("textEditor.underline")} icon={<UnderlineIcon />} />
          <MarkButton format="strikethrough" label={t("textEditor.strikethrough")} icon={<StrikethroughIcon />} />
          <MarkButton format="code" label={t("textEditor.code")} icon={<CodeIcon />} />
          <ToolbarDivider />
          <BlockButton format="block-quote" label={t("textEditor.quote")} icon={<QuoteIcon />} />
          <BlockButton format="bulleted-list" label={t("textEditor.bulletedList")} icon={<BulletListIcon />} />
          <BlockButton format="numbered-list" label={t("textEditor.numberedList")} icon={<NumberedListIcon />} />
          <ToolbarDivider />
          <BlockButton format="left" label={t("textEditor.alignLeft")} icon={<AlignLeftIcon />} />
          <BlockButton format="center" label={t("textEditor.alignCenter")} icon={<AlignCenterIcon />} />
          <BlockButton format="right" label={t("textEditor.alignRight")} icon={<AlignRightIcon />} />
          <BlockButton format="justify" label={t("textEditor.justify")} icon={<AlignJustifyIcon />} />
          <ToolbarDivider />
          <LinkButton />
          <TagButton />
          {conditionVariables && <ConditionButton onInsert={setOpenBranchPath} />}
          {variables && <VariableButton variables={variables} />}
          <ImageButton onAdd={handleAddImage} />
        </Box>
        <TagHint>
        <Editable
          style={{
            outline: "none",
            flex: 1,
            overflowY: "auto",
            padding: "0px 14px 12px",
          }}
          className="editable"
          renderElement={renderElement}
          renderLeaf={renderLeaf}
          decorate={decorate}
          spellCheck
          autoFocus
          onKeyDown={(event) => {
            if (
              (isHotkey("left", event) || isHotkey("right", event)) &&
              stepAcrossLinkEdge(editor, isHotkey("left", event))
            ) {
              event.preventDefault();
              return;
            }
            if (isHotkey("shift+enter", event)) {
              event.preventDefault();
              editor.insertText("\n");
              return;
            }
            if (
              (isHotkey("enter", event) && (handleEmptyBlockEscape(editor) || escapeBranch(editor))) ||
              (isHotkey("backspace", event) && (handleEmptyBlockEscape(editor) || guardBranchStart(editor)))
            ) {
              event.preventDefault();
              return;
            }
            for (const hotkey in HOTKEYS) {
              if (isHotkey(hotkey, event)) {
                event.preventDefault();
                const mark = HOTKEYS[hotkey];
                toggleMark(editor, mark);
              }
            }
          }}
        />
        </TagHint>
        {openBranchPath && (
          <BranchPopover path={openBranchPath} onClose={() => setOpenBranchPath(null)} />
        )}
      </Slate>
      </BranchContext.Provider>
    </Box>
  );
};

const readTags = (element: HTMLElement | null) => element?.dataset.tags?.split(" ") ?? [];

/**
 * Shows the tags of the prose under the pointer: the tagged text's and its tagged block's, from the
 * `data-tags` that `Leaf` and `Element` write. Typing or dragging a selection hides it until the
 * pointer moves again.
 */
const TagHint: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [rows, setRows] = useState<TagHintRow[]>([]);
  // Mouse moves arrive faster than renders, so compare against the latest anchor, not state.
  const anchorRef = useRef<HTMLElement | null>(null);

  const show = useCallback((next: HTMLElement | null, nextRows?: TagHintRow[]) => {
    if (next === anchorRef.current) return;
    anchorRef.current = next;
    if (nextRows) setRows(nextRows);
    setAnchor(next);
  }, []);
  const handleMouseMove = useCallback(
    (event: React.MouseEvent) => {
      const target = event.target as HTMLElement;
      const text = target.closest<HTMLElement>(".sq-tagged");
      const block = target.closest<HTMLElement>(".sq-tagged-block");
      const next = event.buttons ? null : (text ?? block);
      show(next, next ? getTagHintRows(readTags(text), readTags(block)) : undefined);
    },
    [show],
  );
  const hide = useCallback(() => show(null), [show]);

  return (
    <Tooltip
      open={!!anchor}
      title={
        <Box component="span" sx={{ display: "grid", gridTemplateColumns: "auto auto", columnGap: "8px" }}>
          {rows.map((row) => (
            <Fragment key={row.label}>
              <span>{row.label}</span>
              <span>{row.tags}</span>
            </Fragment>
          ))}
        </Box>
      }
      placement="top-start"
      describeChild
      disableFocusListener
      disableHoverListener
      disableTouchListener
      disableInteractive
      slotProps={{ popper: { anchorEl: anchor } }}
    >
      <Box
        sx={{ flex: 1, minHeight: "0px", display: "flex", flexDirection: "column" }}
        onMouseMove={handleMouseMove}
        onMouseLeave={hide}
        onKeyDown={hide}
      >
        {children}
      </Box>
    </Tooltip>
  );
};

const toggleBlock = (
  editor: CustomEditor,
  format: CustomElementType | CustomElementAlign,
) => {
  const isActive = isBlockActive(editor, format);
  const isList = CustomElementLists.includes(format);

  Transforms.unwrapNodes(editor, {
    match: (n) =>
      !Editor.isEditor(n) &&
      SlateElement.isElement(n) &&
      CustomElementLists.includes(n.type) &&
      !CustomElementAligns.includes(format),
    split: true,
  });
  let newProperties;
  if (CustomElementAligns.includes(format)) {
    newProperties = {
      align: isActive ? undefined : (format as CustomElementAlign),
    };
  } else {
    newProperties = {
      type: isActive
        ? "paragraph"
        : isList
          ? "list-item"
          : (format as
              | "image"
              | "paragraph"
              | "block-quote"
              | "bulleted-list"
              | "numbered-list"
              | "list-item"
              | "heading-one"
              | "heading-two"),
    };
  }
  Transforms.setNodes(editor, newProperties);

  if (!isActive && isList) {
    const block: CustomElement = {
      type: format as CustomElementType,
      children: [],
    };
    Transforms.wrapNodes(editor, block);
  }
};

const toggleMark = (editor: CustomEditor, mark: CustomTextMark) => {
  const isActive = isMarkActive(editor, mark);
  if (isActive) {
    Editor.removeMark(editor, mark);
  } else {
    Editor.addMark(editor, mark, true);
  }
};

const handleEmptyBlockEscape = (editor: CustomEditor): boolean => {
  const { selection } = editor;
  if (!selection || !Range.isCollapsed(selection)) return false;

  const [blockMatch] = Editor.nodes(editor, {
    match: (n) =>
      !Editor.isEditor(n) &&
      SlateElement.isElement(n) &&
      (n.type === "list-item" || n.type === "block-quote"),
  });
  if (!blockMatch) return false;

  const [blockNode, blockPath] = blockMatch;
  if (Editor.string(editor, blockPath) !== "") return false;

  const node = blockNode as CustomElement;
  if (node.type === "list-item") {
    const [parentMatch] = Editor.nodes(editor, {
      match: (n) =>
        !Editor.isEditor(n) &&
        SlateElement.isElement(n) &&
        (n.type === "bulleted-list" || n.type === "numbered-list"),
    });
    const parentType = parentMatch
      ? (parentMatch[0] as CustomElement).type
      : "bulleted-list";
    toggleBlock(editor, parentType as CustomElementType);
    return true;
  }

  if (node.type === "block-quote") {
    toggleBlock(editor, "block-quote");
    return true;
  }

  return false;
};

const isBlockActive = (
  editor: CustomEditor,
  format: CustomElementType | CustomElementAlign,
) => {
  const { selection } = editor;
  if (!selection) return false;

  const blockType = CustomElementAligns.includes(format) ? "align" : "type";
  const [match] = Array.from(
    Editor.nodes(editor, {
      at: Editor.unhangRange(editor, selection),
      match: (n) =>
        !Editor.isEditor(n) &&
        SlateElement.isElement(n) &&
        n[blockType] === format,
    }),
  );

  return !!match;
};

const isMarkActive = (editor: CustomEditor, mark: CustomTextMark) => {
  const marks = Editor.marks(editor);
  return marks ? marks[mark] === true : false;
};

const Element: React.FC<RenderElementProps> = ({
  attributes,
  children,
  element,
}) => {
  const style = { textAlign: element.align };
  const tagged = element.tags?.length
    ? { className: "sq-tagged-block", "data-tags": element.tags.join(" ") }
    : {};
  switch (element.type) {
    case "block-quote":
      return (
        <blockquote style={style} {...tagged} {...attributes}>
          {children}
        </blockquote>
      );
    case "bulleted-list":
      return (
        <ul style={style} {...attributes}>
          {children}
        </ul>
      );
    case "heading-one":
      return (
        <h1 style={style} {...tagged} {...attributes}>
          {children}
        </h1>
      );
    case "heading-two":
      return (
        <h2 style={style} {...tagged} {...attributes}>
          {children}
        </h2>
      );
    case "list-item":
      return (
        <li style={style} {...tagged} {...attributes}>
          {children}
        </li>
      );
    case "numbered-list":
      return (
        <ol style={style} {...attributes}>
          {children}
        </ol>
      );
    case "image":
      return (
        <Image attributes={attributes} element={element}>
          {children}
        </Image>
      );
    case "conditional":
      return (
        <div {...attributes} className="sq-conditional">
          {children}
        </div>
      );
    case "branch":
      return (
        <Branch attributes={attributes} element={element}>
          {children}
        </Branch>
      );
    case "link":
      return (
        <span {...attributes} className="sq-link">
          <InlineChromiumBugfix />
          {children}
          <InlineChromiumBugfix />
        </span>
      );
    default:
      return (
        <p style={style} {...tagged} {...attributes}>
          {children}
        </p>
      );
  }
};

/** Chromium can't place the caret at an inline's edges without a character there to anchor it. */
const InlineChromiumBugfix = () => (
  <span contentEditable={false} style={{ fontSize: 0 }}>
    {String.fromCodePoint(160)}
  </span>
);

const Image: React.FC<RenderElementProps> = ({
  attributes,
  children,
  element,
}) => {
  const { t } = useTranslation();
  const editor = useSlate();
  const selected = useSelected();
  const focused = useFocused();
  const active = selected && focused;
  const src = useStore(selectImageData).get(element.image) ?? element.url;
  return (
    <div {...attributes}>
      <div contentEditable={false} className={active ? "sq-image sq-image--selected" : "sq-image"}>
        <img src={src} />
        {active && (
          // Focusing it would blur the editor and unmount it before the click; Delete and Backspace cover the keyboard.
          <ButtonBase
            className="sq-image-delete"
            aria-label={t("textEditor.deleteImage")}
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => Transforms.removeNodes(editor, { at: ReactEditor.findPath(editor as ReactEditor, element) })}
          >
            <TrashIcon sx={{ fontSize: "12px" }} />
          </ButtonBase>
        )}
      </div>
      {children}
    </div>
  );
};

const Branch: React.FC<RenderElementProps> = ({ attributes, children, element }) => {
  const { t } = useTranslation();
  // Slate memoizes individual elements; the branch label also depends on its parent's `random` flag.
  const editor = useSlate();
  const { variables, nodeLabels, openBranch } = useContext(BranchContext);
  const path = ReactEditor.findPath(editor as ReactEditor, element);
  const random = !!(SlateNode.parent(editor, path) as CustomElement).random;
  const label = getBranchLabel(element.conditions ?? [], path[path.length - 1] === 0, variables, random, nodeLabels)
    .map((p) => p.text)
    .join("");
  return (
    <div {...attributes} className="sq-branch">
      <ButtonBase
        contentEditable={false}
        className="sq-branch-label"
        aria-haspopup="dialog"
        aria-label={t("textEditor.editCondition", { label })}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => openBranch(ReactEditor.findPath(editor as ReactEditor, element))}
      >
        <NodeKindIcon glyph={random ? "random" : "fork"} />
        <span>{label}</span>
        <SelectCaret />
      </ButtonBase>
      {children}
    </div>
  );
};

/** The branch label's element; Slate maps a node to its DOM only once it has mounted. */
const branchLabelAt = (editor: CustomEditor, path: Path): HTMLElement | null => {
  if (!SlateNode.has(editor, path)) return null;
  const dom = ReactEditor.toDOMNode(editor as ReactEditor, SlateNode.get(editor, path));
  return dom.querySelector<HTMLElement>(".sq-branch-label");
};

const BranchPopover: React.FC<{ path: Path; onClose: () => void }> = ({ path, onClose }) => {
  const { t } = useTranslation();
  const editor = useSlate();
  const { variables } = useContext(BranchContext);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const node = SlateNode.has(editor, path) ? SlateNode.get(editor, path) : undefined;
  useLayoutEffect(() => setAnchor(branchLabelAt(editor, path)), [editor, path]);
  const popover = useRef<PopoverActions>(null);
  const reposition = useCallback(() => popover.current?.updatePosition(), []);
  const siblings = node && (SlateNode.parent(editor, path) as CustomElement).children;
  const meaningTargets = useMemo(
    () =>
      isBranch(node)
        ? getMeaningTargets(
            node.conditions ?? [],
            variables,
            siblings.filter(isBranch).flatMap((b) => b.conditions ?? []),
          )
        : [],
    [node, siblings, variables],
  );
  if (!isBranch(node) || !anchor) return null;

  const conditions = node.conditions ?? [];
  const conditional = SlateNode.parent(editor, path) as CustomElement;
  const index = path[path.length - 1];
  const isOnlyBranch = conditional.children.length === 1;
  const isLastBranch = index === conditional.children.length - 1;
  const setConditions = (next: Condition[]) => setBranchConditions(editor, path, next);
  /** Focus goes back to the editor's selection, not to whatever held it before the popover opened. */
  const close = () => {
    onClose();
    ReactEditor.focus(editor as ReactEditor);
  };

  return (
    <Popover
      open
      action={popover}
      anchorEl={anchor}
      onClose={close}
      disableRestoreFocus
      disableEnforceFocus
      anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
      slotProps={{ paper: { sx: { width: "380px", maxWidth: "calc(100vw - 32px)" } } }}
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: "6px", padding: "8px" }}>
        <ConditionList
          conditions={conditions}
          variableList={variables}
          onUpdate={(i, data) => setConditions(conditions.map((c, j) => (j === i ? { ...c, ...data } : c)))}
          onDelete={(i) => setConditions(conditions.filter((_, j) => j !== i))}
        />
        {conditions.length === 0 && (
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {conditional.random
              ? t("textEditor.randomBranchHint")
              : index === 0
                ? t("textEditor.alwaysShown")
                : t("textEditor.otherwiseShown")}
          </Typography>
        )}
        {!isOnlyBranch && (
          <Box sx={{ "& .MuiFormControlLabel-label": { fontSize: "12px" } }}>
            <Checkbox
              label={t("textEditor.randomBranch")}
              checked={!!conditional.random}
              onChange={(checked) => setConditionalRandom(editor, path, checked)}
            />
          </Box>
        )}
        <ConditionMeaningTests targets={meaningTargets} onResize={reposition} />
        <Box sx={{ display: "flex", gap: "4px" }}>
          <Button
            variant="text"
            onClick={() => setConditions([...conditions, blankCondition()])}
            sx={smallButtonSx}
          >
            {t("textEditor.addCondition")}
          </Button>
          <Box sx={{ flex: 1 }} />
          <Button
            variant="text"
            onClick={() => {
              addBranch(editor, path, isLastBranch && conditions.length > 0 ? [] : [blankCondition()]);
              close();
            }}
            sx={smallButtonSx}
          >
            {t("textEditor.addBranch")}
          </Button>
          <Button
            variant="text"
            color="error"
            onClick={() => {
              removeBranch(editor, path);
              close();
            }}
            sx={smallButtonSx}
          >
            {isOnlyBranch ? t("textEditor.removeCondition") : t("textEditor.deleteBranch")}
          </Button>
        </Box>
      </Box>
    </Popover>
  );
};

const Leaf: React.FC<RenderLeafProps> = ({ attributes, children, leaf }) => {
  if (leaf.variableBrace) {
    children = <span className="variableBrace">{children}</span>;
  }
  if (leaf.variable) {
    children = <span className={VARIABLE_CLASS}>{children}</span>;
  }
  if (leaf.bold) {
    children = <strong>{children}</strong>;
  }
  if (leaf.code) {
    children = <code>{children}</code>;
  }
  if (leaf.italic) {
    children = <em>{children}</em>;
  }
  if (leaf.underline) {
    children = <u>{children}</u>;
  }
  if (leaf.strikethrough) {
    children = (
      <span style={{ textDecoration: "line-through" }}>{children}</span>
    );
  }
  if (leaf.tags?.length) {
    return (
      <span {...attributes} className="sq-tagged" data-tags={leaf.tags.join(" ")}>
        {children}
      </span>
    );
  }
  return <span {...attributes}>{children}</span>;
};

const ToolbarButton = styled(ButtonBase)(({ theme }) => ({
  minWidth: "26px",
  height: "22px",
  padding: "0 6px",
  gap: "6px",
  fontSize: "11px",
  color: theme.palette.text.primary,
  "&:hover": { backgroundColor: theme.palette.tokens.hover },
  "&[aria-pressed='true']": {
    backgroundColor: theme.palette.tokens.selection,
    color: theme.palette.tokens.onSelection,
  },
  "& .MuiSvgIcon-root": { fontSize: "18px" },
  "&.Mui-disabled": { color: theme.palette.text.disabled },
}));

const ToolbarDivider = () => (
  <Box
    component="span"
    aria-hidden
    sx={{ width: "1px", height: "16px", mx: "6px", backgroundColor: "divider" }}
  />
);

interface FormatButtonProps {
  label: string;
  icon: React.ReactNode;
}

const BlockButton: React.FC<
  FormatButtonProps & { format: CustomElementType | CustomElementAlign }
> = ({ label, icon, format }) => {
  const editor = useSlate();
  return (
    <Tooltip title={label}>
      <ToolbarButton
        aria-label={label}
        aria-pressed={isBlockActive(editor, format)}
        onMouseDown={(e) => {
          e.preventDefault();
          toggleBlock(editor, format);
        }}
      >
        {icon}
      </ToolbarButton>
    </Tooltip>
  );
};

const MarkButton: React.FC<FormatButtonProps & { format: CustomTextMark }> = ({
  label,
  icon,
  format,
}) => {
  const editor = useSlate();
  return (
    <Tooltip title={label}>
      <ToolbarButton
        aria-label={label}
        aria-pressed={isMarkActive(editor, format)}
        onMouseDown={(e) => {
          e.preventDefault();
          toggleMark(editor, format);
        }}
      >
        {icon}
      </ToolbarButton>
    </Tooltip>
  );
};

const LinkButton = () => {
  const { t } = useTranslation();
  const editor = useSlate();
  const active = isLinkActive(editor);
  const label = active ? t("textEditor.removeLink") : t("textEditor.linkTooltip");
  return (
    <Tooltip title={label}>
      <span>
        <ToolbarButton
          aria-label={active ? t("textEditor.removeLink") : t("textEditor.link")}
          aria-pressed={active}
          disabled={!active && (!editor.selection || Range.isCollapsed(editor.selection))}
          onMouseDown={(e) => {
            e.preventDefault();
            toggleLink(editor);
          }}
        >
          {active ? (
            <UnlinkIcon sx={{ fontSize: "12px" }} />
          ) : (
            <LinkIcon sx={{ fontSize: "12px" }} />
          )}
          {t("textEditor.link")}
        </ToolbarButton>
      </span>
    </Tooltip>
  );
};

/** Tags the selected text or its blocks; the range is tracked while the popover holds focus. */
const TagButton = () => {
  const { t } = useTranslation();
  const editor = useSlate();
  const nodes = useStore(selectNodes);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [target, setTarget] = useState<TagTarget>("text");
  const rangeRef = useRef<RangeRef | null>(null);
  const options = useMemo(() => getStoryTags(nodes), [nodes]);

  const range = rangeRef.current?.current;
  const collapsed = !range || Range.isCollapsed(range);
  const tags = range ? getSelectionTags(editor, target, range) : [];

  // The range is let go when the content is replaced from outside (by undo); nothing is left to tag.
  useLayoutEffect(() => {
    if (anchor && !range) {
      rangeRef.current = null;
      setAnchor(null);
    }
  }, [anchor, range]);

  const open = (el: HTMLElement) => {
    if (!editor.selection) return;
    rangeRef.current = Editor.rangeRef(editor, editor.selection);
    setTarget(Range.isCollapsed(editor.selection) ? "block" : "text");
    setAnchor(el);
  };
  const close = () => {
    const last = rangeRef.current?.unref();
    rangeRef.current = null;
    setAnchor(null);
    if (last) Transforms.select(editor, last);
    ReactEditor.focus(editor as ReactEditor);
  };

  return (
    <>
      <Tooltip title={t("textEditor.tagTooltip")}>
        <span>
          <ToolbarButton
            aria-label={t("textEditor.tag")}
            aria-haspopup="dialog"
            aria-expanded={!!anchor}
            disabled={!editor.selection}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => open(e.currentTarget)}
          >
            <TagIcon sx={{ fontSize: "12px" }} />
            {t("textEditor.tag")}
          </ToolbarButton>
        </span>
      </Tooltip>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={close}
        disableRestoreFocus
        disableEnforceFocus
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{ paper: { sx: { width: "280px", maxWidth: "calc(100vw - 32px)" } } }}
      >
        <Box sx={{ display: "flex", flexDirection: "column", gap: "8px", padding: "8px" }}>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={target}
            onChange={(_, value: TagTarget | null) => value && setTarget(value)}
            aria-label={t("textEditor.tag")}
          >
            <ToggleButton value="text" disabled={collapsed} sx={{ flex: 1 }}>
              {t("textEditor.selection")}
            </ToggleButton>
            <ToggleButton value="block" sx={{ flex: 1 }}>
              {t("textEditor.paragraph")}
            </ToggleButton>
          </ToggleButtonGroup>
          <TagsInput
            key={target}
            id="prose-tags"
            autoFocus
            tags={tags}
            options={options}
            onChange={(next) => range && setSelectionTags(editor, target, next ?? [], range)}
          />
        </Box>
      </Popover>
    </>
  );
};

const ConditionButton: React.FC<{ onInsert: (branchPath: Path) => void }> = ({ onInsert }) => {
  const { t } = useTranslation();
  const editor = useSlate();
  return (
    <Tooltip title={t("textEditor.conditionTooltip")}>
      <ToolbarButton
        aria-label={t("textEditor.condition")}
        onMouseDown={(e) => {
          e.preventDefault();
          const branchPath = insertConditional(editor, [blankCondition()]);
          if (branchPath) onInsert(branchPath);
        }}
      >
        <BranchIcon sx={{ fontSize: "12px" }} />
        {t("textEditor.condition")}
      </ToolbarButton>
    </Tooltip>
  );
};

const VariableButton: React.FC<{ variables: Variable[] }> = ({ variables }) => {
  const { t } = useTranslation();
  const editor = useSlate();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  const insertVariable = useCallback(
    (name: string) => {
      setAnchor(null);
      if (!editor.selection) Transforms.select(editor, Editor.end(editor, []));
      Transforms.insertText(editor, `{{${name}}}`);
      ReactEditor.focus(editor as ReactEditor);
    },
    [editor],
  );

  return (
    <>
      <Tooltip title={t("textEditor.variableTooltip", { open: "{", close: "}" })}>
        <ToolbarButton
          aria-haspopup="menu"
          aria-expanded={!!anchor}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => setAnchor(e.currentTarget)}
        >
          <Box component="span" sx={{ color: "secondary.main" }}>
            {"{x}"}
          </Box>
          {t("textEditor.variable")}
        </ToolbarButton>
      </Tooltip>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {variables.map((variable) => (
          <VariableMenuItem
            key={`${variable.id}-${variable.name}`}
            variable={variable}
            onClick={() => insertVariable(variable.name)}
          />
        ))}
      </Menu>
    </>
  );
};

const ImageButton: React.FC<{ onAdd: () => void }> = ({ onAdd }) => {
  const { t } = useTranslation();
  const editor = useSlate();
  const hasImages = useStore(selectImages).length > 0;
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  const close = () => {
    setAnchor(null);
    ReactEditor.focus(editor as ReactEditor);
  };

  return (
    <>
      <Tooltip title={t("textEditor.imageTooltip")}>
        <ToolbarButton
          aria-label={t("textEditor.image")}
          aria-haspopup={hasImages ? "dialog" : undefined}
          aria-expanded={hasImages ? !!anchor : undefined}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => (hasImages ? setAnchor(e.currentTarget) : onAdd())}
        >
          <ImageIcon sx={{ fontSize: "12px" }} />
          {t("textEditor.image")}
        </ToolbarButton>
      </Tooltip>
      {anchor && (
        <ImagePicker
          anchorEl={anchor}
          label={t("images.insert")}
          onClose={close}
          onPick={(image) => {
            insertImage(editor, { image });
            close();
          }}
          onAdd={() => {
            close();
            onAdd();
          }}
        />
      )}
    </>
  );
};
