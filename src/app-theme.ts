import { createTheme, Shadows } from "@mui/material";
import { VARIABLE_TYPE } from "@models";
import { COLOR_TOKENS, ColorMode, ColorTokens } from "./color-mode";

export const FONT_MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
export const FONT_PROSE =
  '"IBM Plex Sans Variable", "IBM Plex Sans", system-ui, sans-serif';

const variableColors = (t: ColorTokens) => {
  const color = (main: string) => ({
    main,
    background: t.raised,
    text: t.panel,
  });
  return {
    [VARIABLE_TYPE.TEXT]: color(t.cyan),
    [VARIABLE_TYPE.NUMBER]: color(t.green),
    [VARIABLE_TYPE.BOOLEAN]: color(t.magenta),
    [VARIABLE_TYPE.LIST]: color(t.red),
    [VARIABLE_TYPE.MAP]: color(t.orange),
    [VARIABLE_TYPE.BUTTON]: color(t.amber),
    [VARIABLE_TYPE.NODE]: color(t.accentText),
  };
};

/** CSS custom properties mirroring the tokens, for `.component.css` files. */
export const tokenCssVariables = (mode: ColorMode): Record<string, string> => {
  const vars: Record<string, string> = {
    "--sq-font-mono": FONT_MONO,
    "--sq-font-prose": FONT_PROSE,
  };
  for (const [key, value] of Object.entries(COLOR_TOKENS[mode])) {
    vars[`--sq-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`] = value;
  }
  return vars;
};

const sectionLabel = {
  fontSize: "11px",
  fontWeight: 600,
  letterSpacing: "0.08em",
  textTransform: "uppercase" as const,
};

export const createAppTheme = (mode: ColorMode) => {
  const t = COLOR_TOKENS[mode];
  const selected = {
    backgroundColor: t.selection,
    color: t.onSelection,
    "& .MuiListItemIcon-root, & .MuiSvgIcon-root": { color: t.onSelection },
  };
  const focusRing = { outline: `2px solid ${t.accentText}`, outlineOffset: "1px" };

  return createTheme({
    shape: { borderRadius: 0 },
    shadows: Array(25).fill("none") as Shadows,
    typography: {
      fontFamily: FONT_MONO,
      fontSize: 13,
      button: { textTransform: "none", fontWeight: 500 },
      overline: { ...sectionLabel, lineHeight: 2 },
      subtitle1: { ...sectionLabel, color: t.textMuted },
      subtitle2: { fontSize: "12px", color: t.textMuted },
    },
    palette: {
      mode: mode === "light" ? "light" : "dark",
      tokens: t,
      primary: {
        main: t.accent,
        light: t.accentText,
        dark: t.accent,
        contrastText: t.onAccent,
      },
      secondary: { main: t.cyan, contrastText: t.panel },
      error: { main: t.red, contrastText: t.panel },
      warning: { main: t.amber, contrastText: t.panel },
      success: { main: t.green, contrastText: t.panel },
      info: { main: t.accentText, contrastText: t.panel },
      background: { default: t.canvas, paper: t.panel },
      text: { primary: t.text, secondary: t.textMuted, disabled: t.textDisabled },
      divider: t.border,
      action: {
        active: t.textMuted,
        hover: t.hover,
        selected: t.raised,
        focus: t.hover,
        disabled: t.textDisabled,
        disabledBackground: t.raised,
      },
      variables: variableColors(t),
    },
    components: {
      MuiButtonBase: {
        defaultProps: { disableRipple: true },
        // Native <button>s don't inherit the page font.
        styleOverrides: { root: { fontFamily: "inherit", "&.Mui-focusVisible": focusRing } },
      },
      MuiPaper: {
        styleOverrides: { root: { backgroundImage: "none" } },
      },
      MuiDialog: {
        styleOverrides: { paper: { border: `1px solid ${t.borderStrong}` } },
      },
      MuiPopover: {
        styleOverrides: { paper: { border: `1px solid ${t.borderStrong}` } },
      },
      MuiDrawer: {
        styleOverrides: { paper: { backgroundColor: t.panel } },
      },
      MuiTabs: {
        styleOverrides: {
          root: {
            minHeight: "30px",
            backgroundColor: t.raised,
            borderBottom: `1px solid ${t.border}`,
          },
          indicator: { display: "none" },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            ...sectionLabel,
            minWidth: 0,
            minHeight: "30px",
            padding: "0 14px",
            color: t.textMuted,
            borderTop: "2px solid transparent",
            borderRight: `1px solid ${t.border}`,
            "&:hover": { backgroundColor: t.hover },
            "&.Mui-selected": {
              color: t.text,
              backgroundColor: t.panel,
              borderTopColor: t.accent,
            },
            "&.Mui-disabled": {
              color: t.textDisabled,
              "& span": { color: "inherit", textDecoration: "none" },
            },
          },
        },
      },
      MuiDivider: {
        styleOverrides: { root: { borderColor: t.border } },
      },
      MuiButton: {
        styleOverrides: {
          textPrimary: {
            color: t.accentText,
            "&:hover": { backgroundColor: t.hover },
          },
          outlined: {
            borderColor: t.borderStrong,
            "&:hover": { backgroundColor: t.hover, borderColor: t.text },
          },
          outlinedPrimary: { color: t.accentText, borderColor: t.borderStrong },
        },
      },
      MuiLink: {
        defaultProps: { color: t.accentText },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            backgroundColor: t.input,
            "&:hover .MuiOutlinedInput-notchedOutline": {
              borderColor: t.borderStrong,
            },
            "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
              borderColor: t.accentText,
            },
            "&.Mui-error .MuiOutlinedInput-notchedOutline, &.Mui-error:hover .MuiOutlinedInput-notchedOutline":
              { borderColor: t.red },
            "&.Mui-disabled": {
              backgroundColor: "transparent",
              "& .MuiSvgIcon-root, & .MuiInputAdornment-root p": { color: t.textDisabled },
            },
            "&.Mui-disabled .MuiOutlinedInput-notchedOutline, &.Mui-disabled:hover .MuiOutlinedInput-notchedOutline":
              { borderColor: t.borderStrong, borderStyle: "dashed" },
          },
          notchedOutline: { borderColor: t.border },
        },
      },
      MuiInputLabel: {
        styleOverrides: {
          root: { "&.Mui-focused": { color: t.accentText } },
        },
      },
      MuiSelect: {
        styleOverrides: {
          icon: { color: t.textMuted, "&.Mui-disabled": { display: "none" } },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: { backgroundColor: t.panel },
          list: { paddingTop: "4px", paddingBottom: "4px" },
        },
      },
      MuiMenuItem: {
        styleOverrides: {
          root: {
            padding: "3px 12px",
            fontSize: "12px",
            lineHeight: "18px",
            "& + .MuiDivider-root": { marginTop: "4px", marginBottom: "4px" },
            "&:hover": { backgroundColor: t.hover },
            "&.Mui-selected, &.Mui-selected:hover, &.Mui-selected.Mui-focusVisible":
              selected,
          },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            "&:hover": { backgroundColor: t.hover },
            "&.Mui-selected, &.Mui-selected:hover": selected,
          },
        },
      },
      MuiAutocomplete: {
        styleOverrides: {
          paper: { backgroundColor: t.panel },
          listbox: { paddingTop: "4px", paddingBottom: "4px" },
          noOptions: { padding: "3px 12px", fontSize: "12px", lineHeight: "18px" },
          loading: { padding: "3px 12px", fontSize: "12px", lineHeight: "18px" },
          option: {
            minHeight: "auto !important",
            padding: "3px 12px !important",
            fontSize: "12px",
            lineHeight: "18px",
            "&:hover, &.Mui-focused": { backgroundColor: `${t.hover} !important` },
            '&[aria-selected="true"], &[aria-selected="true"].Mui-focused': {
              backgroundColor: `${t.selection} !important`,
              color: t.onSelection,
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 0,
            height: "20px",
            fontSize: "12px",
            backgroundColor: t.raised,
            color: t.text,
          },
          deleteIcon: { color: t.textMuted, "&:hover": { color: t.text } },
        },
      },
      MuiSwitch: {
        styleOverrides: {
          switchBase: {
            color: t.textMuted,
            "&.Mui-checked": {
              color: t.onAccent,
              "& + .MuiSwitch-track": { backgroundColor: t.accent, opacity: 1 },
            },
          },
          thumb: { borderRadius: 0 },
          track: { borderRadius: 0, backgroundColor: t.borderStrong, opacity: 1 },
        },
      },
      MuiCheckbox: {
        styleOverrides: {
          root: {
            "&.Mui-checked": { color: t.accentText },
            "&.Mui-disabled": { color: t.textDisabled },
          },
        },
      },
      MuiRadio: {
        styleOverrides: {
          root: {
            "&.Mui-checked": { color: t.accentText },
            "&.Mui-disabled": { color: t.textDisabled },
          },
        },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            borderColor: t.borderStrong,
            color: t.textMuted,
            "&:hover": { backgroundColor: t.hover },
            "&.Mui-selected, &.Mui-selected:hover": selected,
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            backgroundColor: t.text,
            color: t.panel,
            fontFamily: FONT_MONO,
            fontSize: "11px",
          },
          arrow: { color: t.text },
        },
      },
      MuiSvgIcon: {
        styleOverrides: {
          fontSizeSmall: { fontSize: "18px" },
          fontSizeLarge: { fontSize: "36px" },
        },
      },
    },
  });
};
