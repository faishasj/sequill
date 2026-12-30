import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Box } from "@mui/material";
import { Compartment, EditorState, StateEffect, StateField } from "@codemirror/state";
import {
  Decoration,
  DecorationSet,
  EditorView,
  keymap,
  lineNumbers,
  placeholder,
  scrollPastEnd,
} from "@codemirror/view";
import { defaultKeymap, indentWithTab } from "@codemirror/commands";
import { HighlightStyle, bracketMatching, indentOnInput, syntaxHighlighting } from "@codemirror/language";
import { autocompletion, closeBrackets, closeBracketsKeymap, CompletionSource } from "@codemirror/autocomplete";
import { forceLinting, linter } from "@codemirror/lint";
import { css, cssLanguage } from "@codemirror/lang-css";
import { javascript, javascriptLanguage } from "@codemirror/lang-javascript";
import { tags } from "@lezer/highlight";

export interface CodeCompletions {
  from: number;
  options: { label: string; displayLabel?: string; detail?: string; type?: string }[];
}

export interface CodeDiagnostic {
  from: number;
  to: number;
  message: string;
  /** `warning` unless given. */
  severity?: "error" | "warning";
}

export type CodeLanguage = "css" | "javascript";

export interface CodeEditorProps {
  language: CodeLanguage;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  getCompletions?: (textBefore: string) => CodeCompletions | null;
  getDiagnostics?: (code: string) => CodeDiagnostic[];
  placeholder?: string;
  "aria-label"?: string;
}

export interface CodeEditorHandle {
  focus: () => void;
  /** Replaces the selection with `text`, scrolls it to the top, flashes it and focuses the editor. */
  insert: (text: string) => void;
}

const FLASH_MS = 1200;

/** Sets the flashed range, or clears it with `null`. Positions are in the transaction's new document. */
const setFlash = StateEffect.define<{ from: number; to: number } | null>();

/** Asks the linter to check the code again though it hasn't changed. */
const relint = StateEffect.define<null>();

const flashMark = Decoration.mark({ class: "cm-flash" });

const flashField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(marks, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setFlash)) {
        return effect.value ? Decoration.set(flashMark.range(effect.value.from, effect.value.to)) : Decoration.none;
      }
    }
    return tr.docChanged ? Decoration.none : marks;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const highlightStyle = HighlightStyle.define([
  { tag: [tags.className, tags.labelName, tags.tagName, tags.attributeName], color: "var(--sq-amber)" },
  { tag: tags.propertyName, color: "var(--sq-cyan)" },
  { tag: [tags.string], color: "var(--sq-green)" },
  { tag: [tags.number, tags.unit, tags.color], color: "var(--sq-orange)" },
  { tag: [tags.definitionKeyword, tags.keyword, tags.modifier], color: "var(--sq-magenta)" },
  { tag: tags.variableName, color: "var(--sq-accent-text)" },
  { tag: [tags.blockComment, tags.lineComment], color: "var(--sq-text-muted)" },
]);

const LANGUAGES = {
  css: { mode: css, data: cssLanguage.data, word: /^[\w-]*$/ },
  javascript: { mode: javascript, data: javascriptLanguage.data, word: /^[\w$]*$/ },
};

/** Opaque surfaces only: CodeMirror's translucent defaults are replaced, for high contrast. */
const editorTheme = EditorView.theme({
  "&": {
    height: "100%",
    fontSize: "12px",
    color: "var(--sq-text)",
    backgroundColor: "var(--sq-input)",
  },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--sq-font-mono)", lineHeight: "18px" },
  ".cm-content": { caretColor: "var(--sq-text)", padding: "6px 0" },
  ".cm-content ::selection": { backgroundColor: "var(--sq-selection)", color: "var(--sq-on-selection)" },
  ".cm-cursor": { borderLeftColor: "var(--sq-text)" },
  ".cm-gutters": {
    backgroundColor: "var(--sq-input)",
    color: "var(--sq-text-disabled)",
    border: "none",
  },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 8px 0 12px", minWidth: "24px" },
  // Take wrapped placeholders out of flow so they don't enlarge the line and cursor.
  ".cm-line:has(> .cm-placeholder)": { position: "relative" },
  ".cm-placeholder": {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    padding: "inherit",
    color: "var(--sq-text-disabled)",
  },
  "&.cm-focused .cm-matchingBracket": { backgroundColor: "var(--sq-hover)", outline: "1px solid var(--sq-border-strong)" },
  "&.cm-focused .cm-nonmatchingBracket": { backgroundColor: "var(--sq-hover)", color: "var(--sq-red)" },
  ".cm-tooltip": {
    backgroundColor: "var(--sq-panel)",
    color: "var(--sq-text)",
    border: "1px solid var(--sq-border-strong)",
    borderRadius: 0,
    boxShadow: "none",
    fontFamily: "var(--sq-font-mono)",
    fontSize: "12px",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul": { fontFamily: "var(--sq-font-mono)", maxHeight: "200px" },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li": { padding: "0 12px", lineHeight: "22px" },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]": {
    backgroundColor: "var(--sq-selection)",
    color: "var(--sq-on-selection)",
  },
  ".cm-completionIcon": { display: "none" },
  ".cm-completionMatchedText": { textDecoration: "none", fontWeight: 700 },
  ".cm-completionDetail": { color: "var(--sq-text-muted)", fontStyle: "normal", marginLeft: "12px" },
  "li[aria-selected] .cm-completionDetail": { color: "inherit" },
  ".cm-flash": { backgroundColor: "var(--sq-selection)", color: "var(--sq-on-selection)" },
  ".cm-flash *": { color: "var(--sq-on-selection)" },
  ".cm-lintRange-warning": {
    backgroundImage: "none",
    textDecoration: "underline wavy var(--sq-amber)",
    textUnderlineOffset: "3px",
  },
  ".cm-lintRange-error": {
    backgroundImage: "none",
    textDecoration: "underline wavy var(--sq-red)",
    textUnderlineOffset: "3px",
  },
  ".cm-diagnostic": { padding: "4px 8px", borderLeft: "none", maxWidth: "320px", overflowWrap: "anywhere" },
  ".cm-diagnostic-warning": { borderLeft: "3px solid var(--sq-amber)" },
  ".cm-diagnostic-error": { borderLeft: "3px solid var(--sq-red)" },
});

const labelExtensions = (hint: string | undefined, ariaLabel: string | undefined) => [
  placeholder(hint ?? ""),
  EditorView.contentAttributes.of(ariaLabel ? { "aria-label": ariaLabel } : {}),
];

/** Story undo owns Cmd+Z. `language` is mount-only. */
export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(
  (
    { language, value, onChange, onBlur, getCompletions, getDiagnostics, placeholder: hint, "aria-label": ariaLabel },
    ref,
  ) => {
    const { i18n } = useTranslation();
    const hostRef = useRef<HTMLDivElement>(null);
    const viewRef = useRef<EditorView | null>(null);
    const flashTimer = useRef<ReturnType<typeof setTimeout>>();
    const labels = useRef(new Compartment());
    // Extensions are built once; they read the latest props through this ref.
    const props = useRef({ onChange, onBlur, getCompletions, getDiagnostics });
    props.current = { onChange, onBlur, getCompletions, getDiagnostics };

    useImperativeHandle(ref, () => ({
      focus: () => viewRef.current?.focus(),
      insert: (text) => {
        const view = viewRef.current;
        if (!view) return;
        const from = view.state.selection.main.from;
        view.dispatch(view.state.replaceSelection(text), {
          effects: [
            setFlash.of({ from, to: from + text.length }),
            EditorView.scrollIntoView(from, { y: "start", yMargin: 18 }),
          ],
        });
        view.focus();
        clearTimeout(flashTimer.current);
        flashTimer.current = setTimeout(() => view.dispatch({ effects: setFlash.of(null) }), FLASH_MS);
      },
    }));

    useEffect(() => {
      const lang = LANGUAGES[language];
      const extraSource: CompletionSource = (context) => {
        const result = props.current.getCompletions?.(context.state.sliceDoc(0, context.pos));
        return result && { from: result.from, options: result.options, validFor: lang.word };
      };
      const view = new EditorView({
        parent: hostRef.current,
        state: EditorState.create({
          doc: value,
          selection: { anchor: value.length },
          extensions: [
            lineNumbers(),
            indentOnInput(),
            bracketMatching(),
            closeBrackets(),
            lang.mode(),
            lang.data.of({ autocomplete: extraSource }),
            autocompletion({ icons: false }),
            linter(
              (v) =>
                (props.current.getDiagnostics?.(v.state.doc.toString()) ?? []).map((d) => ({
                  ...d,
                  severity: d.severity ?? ("warning" as const),
                })),
              {
                delay: 300,
                needsRefresh: (update) => update.transactions.some((tr) => tr.effects.some((e) => e.is(relint))),
              },
            ),
            syntaxHighlighting(highlightStyle),
            keymap.of([...closeBracketsKeymap, ...defaultKeymap, indentWithTab]),
            EditorView.lineWrapping,
            // Lets the last line scroll to the top, where `insert` puts what it added.
            scrollPastEnd(),
            flashField,
            labels.current.of(labelExtensions(hint, ariaLabel)),
            editorTheme,
            EditorView.updateListener.of((update) => {
              if (update.docChanged) props.current.onChange(update.state.doc.toString());
            }),
            EditorView.domEventHandlers({ blur: () => props.current.onBlur?.() }),
          ],
        }),
      });
      viewRef.current = view;
      return () => {
        clearTimeout(flashTimer.current);
        view.destroy();
        viewRef.current = null;
      };
      // The view is created once; `value` changes arrive through the effect below.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
      const view = viewRef.current;
      const doc = view?.state.doc.toString();
      if (!view || doc === value) return;
      // Replaces only the span that differs, and puts the cursor after it, as an undo would.
      let from = 0;
      while (from < doc.length && from < value.length && doc[from] === value[from]) from++;
      let end = 0;
      while (end < doc.length - from && end < value.length - from && doc[doc.length - 1 - end] === value[value.length - 1 - end]) end++;
      const insert = value.slice(from, value.length - end);
      view.dispatch({
        changes: { from, to: doc.length - end, insert },
        selection: { anchor: from + insert.length },
        scrollIntoView: true,
      });
    }, [value]);

    useEffect(() => {
      viewRef.current?.dispatch({ effects: labels.current.reconfigure(labelExtensions(hint, ariaLabel)) });
    }, [hint, ariaLabel]);

    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({ effects: relint.of(null) });
      forceLinting(view);
    }, [getDiagnostics, i18n.language]);

    return (
      <Box
        ref={hostRef}
        sx={{
          height: "100%",
          minHeight: 0,
          border: 1,
          borderColor: "divider",
          backgroundColor: "tokens.input",
          "&:focus-within": { borderColor: "tokens.borderStrong" },
          "& .cm-editor": { height: "100%" },
        }}
      />
    );
  },
);

CodeEditor.displayName = "CodeEditor";
