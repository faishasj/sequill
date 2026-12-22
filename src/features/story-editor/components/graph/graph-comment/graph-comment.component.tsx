import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useRef } from "react";
import { NodeProps, NodeResizeControl } from "@xyflow/react";
import { Box, useTheme } from "@mui/material";
import { CommentNode, MIN_COMMENT_SIZE } from "@models";
import { getCommentTone } from "@utils";
import { selectSetLayout, useStore } from "@store";
import {
  doAddComment,
  doSelectComment,
  doUpdateComment,
} from "@features/story-editor/store";
import { KeyHint, ResizeCornerIcon } from "@ui";
import { focusNodeElement } from "../../../hooks/use-canvas-keyboard";
import "./graph-comment.component.css";

const Fold: React.FC<{ canvas: string; edge: string }> = ({ canvas, edge }) => (
  <svg
    className="graphComment__fold"
    width="12"
    height="12"
    viewBox="0 0 12 12"
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    <path d="M12 2V12H2V10H4V8H6V6H8V4H10V2Z" fill={canvas} />
    <path d="M0 0H12V2H10V4H8V6H6V8H4V10H2V12H0Z" fill={edge} />
  </svg>
);

/** Commit a draft when its first edit ends so creation and initial text undo together. */
export const GraphComment: React.FC<NodeProps<CommentNode>> = ({
  id,
  data,
  selected,
  width,
  height,
}) => {
  const { t: translate } = useTranslation();
  const t = useTheme().palette.tokens;
  const editing = useStore((s) => s.layout.editingCommentId === id);
  const setLayout = useStore(selectSetLayout);
  const addComment = useStore(doAddComment);
  const updateComment = useStore(doUpdateComment);
  const selectComment = useStore(doSelectComment);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  /** Set once an edit has ended, so the blur that follows Esc doesn't end it twice. */
  const endedRef = useRef(false);

  const { comment, isDraft } = data;
  const tone = getCommentTone(comment);
  const edge = editing ? t.accentText : t[tone.edge];

  const endEdit = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true;
    const text = fieldRef.current?.value ?? comment.text;
    setLayout({ editingCommentId: null, ...(isDraft && { commentDraft: null }) });
    if (isDraft) {
      addComment({ ...comment, text });
      selectComment(comment.id);
    } else if (text !== comment.text) {
      updateComment(comment.id, { text }, translate("undo.editComment"));
    }
    focusNodeElement(comment.id);
  }, [comment, isDraft, setLayout, addComment, selectComment, updateComment, translate]);

  const onResizeEnd = useCallback(
    (_: unknown, params: { x: number; y: number; width: number; height: number }) => {
      const box = {
        position: { x: params.x, y: params.y },
        width: params.width,
        height: params.height,
      };
      if (isDraft) setLayout({ commentDraft: { ...comment, ...box } });
      else updateComment(comment.id, box, translate("undo.resizeComment"));
    },
    [comment, isDraft, setLayout, updateComment, translate],
  );

  useEffect(() => {
    if (!editing) return;
    endedRef.current = false;
    // After the render, so a closing menu has already returned focus to the canvas.
    const frame = requestAnimationFrame(() => {
      const field = fieldRef.current;
      if (!field) return;
      field.focus({ preventScroll: true });
      field.setSelectionRange(field.value.length, field.value.length);
    });
    return () => cancelAnimationFrame(frame);
  }, [editing]);

  return (
    <>
      <Box
        className="graphComment"
        sx={{
          width: `${width ?? 0}px`,
          height: `${height ?? 0}px`,
          backgroundColor: t[tone.fill],
          border: `1px solid ${edge}`,
          outline: editing
            ? `1px solid ${t.accentText}`
            : selected
              ? `1px solid ${t[tone.edge]}`
              : undefined,
          outlineOffset: editing ? 0 : "2px",
        }}
      >
        {editing ? (
          <label className="graphComment__label">
            <span className="graphComment__srOnly">{translate("canvas.comment")}</span>
            <textarea
              ref={fieldRef}
              className="graphComment__text graphComment__field nodrag nopan nowheel"
              defaultValue={comment.text}
              placeholder={translate("explorer.noteToSelf")}
              onBlur={endEdit}
              onKeyDown={(e) => {
                if (e.key !== "Escape") return;
                e.preventDefault();
                e.stopPropagation();
                endEdit();
              }}
            />
          </label>
        ) : (
          <div className="graphComment__text">
            {comment.text || <span className="graphComment__placeholder">{translate("explorer.noteToSelf")}</span>}
          </div>
        )}
        <Fold canvas={t.canvas} edge={edge} />
      </Box>
      {editing && (
        <div className="graphComment__hint">
          <KeyHint keys="esc" action={translate("canvas.done")} />
        </div>
      )}
      {!editing && (
        <>
          <NodeResizeControl
            position="top-right"
            className="graphComment__resize"
            minWidth={MIN_COMMENT_SIZE.width}
            minHeight={MIN_COMMENT_SIZE.height}
            onResizeEnd={onResizeEnd}
          >
            <ResizeCornerIcon sx={{ fontSize: 12 }} />
          </NodeResizeControl>
          <NodeResizeControl
            position="bottom-right"
            className="graphComment__foldResize"
            minWidth={MIN_COMMENT_SIZE.width}
            minHeight={MIN_COMMENT_SIZE.height}
            onResizeEnd={onResizeEnd}
          />
        </>
      )}
    </>
  );
};
