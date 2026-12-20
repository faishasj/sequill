import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Box, ButtonBase, IconButton, Tooltip, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { RecentFile, selectUserData, useStore } from "@store";
import {
  AlertDialog,
  AlertDialogProps,
  AlertSnackbar,
  ContextMenuPosition,
  Hint,
  MnemonicLabel,
  MoreVerticalIcon,
  rowMenuProps,
  StarIcon,
  StarSolidIcon,
  StoryPreview,
  useRowMenu,
  Wordmark,
} from "@ui";
import {
  fileNameOf,
  formatRelativeTime,
  formatShortcut,
  groupRecentStories,
  isEditableTarget,
  isMacPlatform,
  matchesShortcut,
  removeRecentFile,
  setRecentStarred,
  storyDirectory,
  storyTitle,
} from "@utils";
import { exampleStories } from "../../../../examples";
import { themes } from "../../../../themes";
import { useOpenRecent } from "../../hooks/use-open-recent";
import { IS_WEB } from "../../../../platform";

export interface WelcomeProps {
  onNew: () => void;
  onOpen: () => void;
  onOpenExample: (themeId: string) => void;
  onSettings: () => void;
  error: string | null;
  onError: (error: string | null) => void;
  ready: boolean;
}

const SectionLabel: React.FC<{ children: React.ReactNode; id?: string }> = ({
  children,
  id,
}) => (
  <Typography
    id={id}
    variant="overline"
    component="h2"
    sx={{
      height: "28px",
      display: "flex",
      alignItems: "center",
      px: "10px",
      color: "text.secondary",
      borderBottom: "1px solid",
      borderColor: "divider",
    }}
  >
    {children}
  </Typography>
);

const rowSx = {
  width: "100%",
  height: "36px",
  display: "flex",
  alignItems: "center",
  gap: "12px",
  px: "10px",
  justifyContent: "flex-start",
  textAlign: "left",
  fontSize: "13px",
  borderBottom: "1px solid",
  borderColor: "divider",
  "&:hover": { backgroundColor: "tokens.hover" },
  "&:focus-visible, &.Mui-focusVisible": {
    outline: "none",
    backgroundColor: "tokens.selection",
    color: "tokens.onSelection",
    "& *": { color: "inherit" },
  },
} as const;

const STAR_CLASS = "welcome-story-star";
const MORE_CLASS = "welcome-story-more";

/** Keep row action buttons out of tab order so arrow keys move between stories. */
const storyRowSx = {
  ...rowSx,
  gap: 0,
  px: 0,
  "& > *": { flexShrink: 0 },
  [`& .${MORE_CLASS}, & .${STAR_CLASS}:not([aria-pressed="true"])`]: { visibility: "hidden" },
  [`&:hover .${MORE_CLASS}, &:hover .${STAR_CLASS}, &:has(.Mui-focusVisible) .${MORE_CLASS}, &:has(.Mui-focusVisible) .${STAR_CLASS}`]:
    { visibility: "visible" },
  "&:has(.Mui-focusVisible)": rowSx["&:focus-visible, &.Mui-focusVisible"],
} as const;

const rowButtonSx = {
  width: "24px",
  height: "24px",
  color: "text.secondary",
  "&:hover": { color: "text.primary", backgroundColor: "transparent" },
  "& .MuiSvgIcon-root": { fontSize: "12px" },
} as const;

const StoryRow: React.FC<{
  file: RecentFile;
  now: Date;
  onOpen: () => void;
  onToggleStar: () => void;
  onMenu: (position: ContextMenuPosition) => void;
}> = ({ file, now, onOpen, onToggleStar, onMenu }) => {
  const { t } = useTranslation();
  const starLabel = file.starred ? t("mainMenu.unstar") : t("mainMenu.star");
  return (
    <Box sx={storyRowSx} {...rowMenuProps(onMenu)}>
      <Tooltip title={starLabel}>
        <IconButton
          className={STAR_CLASS}
          tabIndex={-1}
          aria-label={starLabel}
          aria-pressed={Boolean(file.starred)}
          onClick={onToggleStar}
          sx={{ ...rowButtonSx, ml: "4px", ...(file.starred && { color: "tokens.amber" }) }}
        >
          {file.starred ? <StarSolidIcon /> : <StarIcon />}
        </IconButton>
      </Tooltip>
      <ButtonBase
        data-story-row
        data-file-path={file.filePath}
        onClick={onOpen}
        disableRipple
        sx={{
          flex: "1 1 0",
          minWidth: 0,
          height: "100%",
          display: "flex",
          alignItems: "center",
          gap: "12px",
          pl: "4px",
          justifyContent: "flex-start",
          textAlign: "left",
          fontSize: "13px",
          color: "inherit",
          "&.Mui-focusVisible": { outline: "none" },
        }}
      >
        <Box
          component="span"
          sx={{
            flex: 1,
            minWidth: 0,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {storyTitle(file)}
        </Box>
        {!IS_WEB && (
          <Box
            component="span"
            sx={{
              width: "220px",
              flexShrink: 1,
              minWidth: 0,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              color: "text.secondary",
            }}
          >
            {storyDirectory(file.filePath)}
          </Box>
        )}
        <Box
          component="span"
          sx={{ width: "110px", flexShrink: 0, textAlign: "right", color: "text.secondary" }}
        >
          {formatRelativeTime(file.modifiedAt, now)}
        </Box>
      </ButtonBase>
      <Tooltip title={t("mainMenu.moreActions")}>
        <IconButton
          className={MORE_CLASS}
          tabIndex={-1}
          aria-label={t("mainMenu.moreActions")}
          aria-haspopup="menu"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            onMenu({ mouseX: rect.left, mouseY: rect.bottom });
          }}
          sx={{ ...rowButtonSx, mx: "4px" }}
        >
          <MoreVerticalIcon />
        </IconButton>
      </Tooltip>
    </Box>
  );
};

export const Welcome: React.FC<WelcomeProps> = ({
  onNew,
  onOpen,
  onOpenExample,
  onSettings,
  error,
  onError: setError,
  ready,
}) => {
  const { t } = useTranslation();
  const userData = useStore(selectUserData);
  const setUserData = useStore((state) => state.setUserData);
  const openRecent = useOpenRecent(ready);
  const { recentFiles } = userData;
  const { starred, recent } = useMemo(() => groupRecentStories(recentFiles), [recentFiles]);
  const mac = isMacPlatform(navigator.platform);
  const [now] = useState(() => new Date());
  const { open: openMenu, element: menu } = useRowMenu();
  const [deleteDialog, setDeleteDialog] = useState<AlertDialogProps | null>(null);

  const storiesRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLDivElement>(null);

  const start: {
    label: string;
    letter: string;
    detail?: string;
    run: () => void;
  }[] = [
    {
      label: t("mainMenu.newStory"),
      letter: "N",
      // ⌘N belongs to the browser, so the web has no shortcut for it.
      detail: IS_WEB ? undefined : formatShortcut("Mod+N", mac),
      run: onNew,
    },
    {
      label: t("mainMenu.open"),
      letter: "O",
      detail: formatShortcut("Mod+O", mac),
      run: onOpen,
    },
    {
      label: t("mainMenu.settings"),
      letter: "T",
      detail: formatShortcut("Mod+,", mac),
      run: onSettings,
    },
  ];

  // Star/delete can remove the menu's focus target; refocus the moved story or nearest remaining row.
  const refocus = useRef<{ filePath: string; index: number } | null>(null);

  // Read current user data; menus may outlive changes from elsewhere.
  const saveRecentFiles = useCallback(
    (edit: (files: RecentFile[]) => RecentFile[], changed: RecentFile) => {
      refocus.current = {
        filePath: changed.filePath,
        index: [...starred, ...recent].findIndex((f) => f.filePath === changed.filePath),
      };
      const current = useStore.getState().userData;
      const updated = { ...current, recentFiles: edit(current.recentFiles) };
      setUserData(updated);
      window.menuAPI.saveUserData(updated);
    },
    [setUserData, starred, recent],
  );

  const open = useCallback(
    async (file: RecentFile) => {
      const error = await openRecent(file.filePath, storyTitle(file));
      if (error) setError(error);
    },
    [openRecent, setError],
  );

  const toggleStar = useCallback(
    (file: RecentFile) =>
      saveRecentFiles(
        (files) =>
          setRecentStarred(
            files,
            file.filePath,
            !files.find((f) => f.filePath === file.filePath)?.starred,
          ),
        file,
      ),
    [saveRecentFiles],
  );

  const reveal = useCallback(
    async (file: RecentFile) => {
      if (!(await window.menuAPI.revealFile(file.filePath)))
        setError(t("export.notFound", { file: fileNameOf(file.filePath) }));
    },
    [t, setError],
  );

  // Web removal deletes the stored story. On failure keep the row and show the error.
  const askToDelete = useCallback(
    (file: RecentFile) =>
      setDeleteDialog({
        title: t("mainMenu.deleteTitle", { title: storyTitle(file) }),
        content: t("mainMenu.deleteDetail"),
        confirmLabel: t("mainMenu.deleteConfirm"),
        onConfirm: async () => {
          const reason = await window.menuAPI.deleteStory?.(file.filePath);
          if (reason) {
            setError(t("mainMenu.deleteFailed", { title: storyTitle(file), reason }));
            return;
          }
          saveRecentFiles((files) => removeRecentFile(files, file.filePath), file);
        },
      }),
    [t, setError, saveRecentFiles],
  );

  const openStoryMenu = (file: RecentFile, position: ContextMenuPosition) =>
    openMenu(
      [
        { label: t("mainMenu.openStory"), action: () => open(file) },
        {
          label: file.starred ? t("mainMenu.unstar") : t("mainMenu.star"),
          action: () => toggleStar(file),
        },
        // Browser stories have no file to reveal; removal deletes them.
        ...(IS_WEB
          ? [{ label: t("mainMenu.deleteStory"), action: () => askToDelete(file), divider: true }]
          : [
              {
                label: mac ? t("export.revealInFinder") : t("export.showInFolder"),
                action: () => reveal(file),
                divider: true,
              },
              {
                label: t("mainMenu.removeFromRecent"),
                action: () => saveRecentFiles((files) => removeRecentFile(files, file.filePath), file),
                divider: true,
              },
            ]),
      ],
      position,
    );

  const storyRows = (files: RecentFile[]) =>
    files.map((file) => (
      <StoryRow
        key={file.filePath}
        file={file}
        now={now}
        onOpen={() => open(file)}
        onToggleStar={() => toggleStar(file)}
        onMenu={(position) => openStoryMenu(file, position)}
      />
    ));

  // Recent files load after mount; refocus only if the user hasn't moved focus.
  const autoFocused = useRef<HTMLElement | null>(null);
  const hasRecent = recentFiles.length > 0;
  useEffect(() => {
    const active = document.activeElement;
    if (active && active !== document.body && active !== autoFocused.current)
      return;
    const target =
      storiesRef.current?.querySelector<HTMLElement>("[data-story-row]") ??
      startRef.current?.querySelector<HTMLElement>("button");
    target?.focus({ preventScroll: true });
    autoFocused.current = target ?? null;
  }, [hasRecent]);

  useEffect(() => {
    const target = refocus.current;
    if (!target) return;
    refocus.current = null;
    const rows = [...(storiesRef.current?.querySelectorAll<HTMLElement>("[data-story-row]") ?? [])];
    const row =
      rows.find((r) => r.dataset.filePath === target.filePath) ??
      rows[Math.min(target.index, rows.length - 1)] ??
      startRef.current?.querySelector<HTMLElement>("button");
    row?.focus({ preventScroll: true });
    row?.scrollIntoView?.({ block: "nearest" });
  }, [recentFiles]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;
      const item = start.find(({ letter }) =>
        matchesShortcut(e, `Alt+${letter}`, mac),
      );
      if (!item) return;
      e.preventDefault();
      item.run();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  /** Navigate only buttons in tab order. */
  const arrowNav = useCallback((e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const buttons = [
      ...e.currentTarget.querySelectorAll<HTMLElement>('button:not([tabindex="-1"])'),
    ];
    const index = buttons.indexOf(document.activeElement as HTMLElement);
    if (index === -1) return;
    e.preventDefault();
    const next = e.key === "ArrowDown" ? index + 1 : index - 1;
    buttons[(next + buttons.length) % buttons.length]?.focus();
  }, []);

  return (
    <Box
      component="main"
      sx={{
        flex: 1,
        minHeight: 0,
        overflowY: "auto",
        display: "flex",
        justifyContent: "center",
      }}
    >
      <Box
        sx={{
          width: "100%",
          maxWidth: "1040px",
          px: "32px",
          py: "56px",
          display: "flex",
          flexDirection: "column",
          gap: "44px",
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "flex-end",
            gap: "28px",
            flexWrap: "wrap",
          }}
        >
          <Box sx={{ color: "text.primary" }}>
            <Wordmark scale={8} />
          </Box>
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              pb: "2px",
            }}
          >
            <Typography sx={{ fontSize: "13px", color: "text.secondary" }}>
              {t("splash.tagline")}
            </Typography>
            <Typography sx={{ fontSize: "13px" }} aria-hidden>
              {t("mainMenu.ready")}
              <Box
                component="span"
                className="welcome-cursor"
                sx={{
                  display: "inline-block",
                  width: "8px",
                  height: "14px",
                  ml: "4px",
                  verticalAlign: "-2px",
                  backgroundColor: "text.primary",
                  animation: "welcome-blink 1s step-end infinite",
                  "@keyframes welcome-blink": { "50%": { opacity: 0 } },
                }}
              />
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: "flex", gap: "40px", flexWrap: "wrap" }}>
          <Box
            component="section"
            aria-labelledby="welcome-start"
            sx={{ width: "300px", flexShrink: 0 }}
          >
            <SectionLabel id="welcome-start">{t("mainMenu.start")}</SectionLabel>
            <Box ref={startRef} onKeyDown={arrowNav}>
              {start.map((item) => (
                <ButtonBase key={item.label} onClick={item.run} sx={rowSx}>
                  <Box component="span" sx={{ flex: 1 }}>
                    <MnemonicLabel label={item.label} letter={item.letter} />
                  </Box>
                  {item.detail && (
                    <Box
                      component="span"
                      sx={{ color: "text.secondary" }}
                    >
                      {item.detail}
                    </Box>
                  )}
                </ButtonBase>
              ))}
            </Box>
          </Box>

          <Box
            ref={storiesRef}
            onKeyDown={arrowNav}
            sx={{
              flex: "999 1 420px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "24px",
            }}
          >
            {starred.length > 0 && (
              <Box component="section" aria-labelledby="welcome-starred">
                <SectionLabel id="welcome-starred">{t("mainMenu.starred")}</SectionLabel>
                {storyRows(starred)}
              </Box>
            )}
            {(recent.length > 0 || starred.length === 0) && (
              <Box component="section" aria-labelledby="welcome-recent">
                <SectionLabel id="welcome-recent">{t("mainMenu.recent")}</SectionLabel>
                {recent.length === 0 ? (
                  <Typography
                    sx={{
                      px: "10px",
                      py: "10px",
                      fontSize: "13px",
                      color: "text.secondary",
                    }}
                  >
                    {t("mainMenu.noRecent")}
                  </Typography>
                ) : (
                  storyRows(recent)
                )}
              </Box>
            )}
            {IS_WEB && <Hint sx={{ px: "10px", mt: "-12px" }}>{t("mainMenu.keptInBrowser")}</Hint>}
          </Box>
        </Box>

        <Box component="section" aria-labelledby="welcome-examples">
          <SectionLabel id="welcome-examples">{t("mainMenu.examples")}</SectionLabel>
          <Box
            sx={{
              mt: "14px",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))",
              gap: "16px",
            }}
          >
            {exampleStories.map((story) => {
              const theme = themes.find((th) => th.id === story.theme);
              return (
                <ButtonBase
                  key={story.theme}
                  onClick={() => onOpenExample(story.theme ?? "")}
                  title={story.blurb}
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "stretch",
                    textAlign: "left",
                    border: "1px solid",
                    borderColor: "divider",
                    "&:hover, &.Mui-focusVisible": {
                      borderColor: "tokens.edgeSelected",
                    },
                  }}
                >
                  <StoryPreview story={story} />
                  <Box
                    sx={{
                      px: "10px",
                      py: "6px",
                      borderTop: "1px solid",
                      borderColor: "divider",
                      backgroundColor: "background.paper",
                    }}
                  >
                    <Typography
                      noWrap
                      sx={{ fontSize: "12px", fontWeight: 600 }}
                    >
                      {story.title}
                    </Typography>
                    <Typography
                      noWrap
                      sx={{ fontSize: "11px", color: "text.secondary" }}
                    >
                      {theme?.name}
                    </Typography>
                  </Box>
                </ButtonBase>
              );
            })}
          </Box>
        </Box>
      </Box>
      {menu}
      <AlertDialog open={!!deleteDialog} dialog={deleteDialog ?? undefined} onClose={() => setDeleteDialog(null)} />
      <AlertSnackbar
        open={error !== null}
        severity="error"
        onClose={() => setError(null)}
        message={error ?? ""}
      />
    </Box>
  );
};
