import { VARIABLE_TYPE } from "@models";
import "@mui/material/styles";
import type { ColorTokens } from "./color-mode";

interface VariableColor {
  main: string;
  background: string;
  /** Text drawn on a `main`-filled surface. */
  text: string;
}

declare module "@mui/material/styles" {
  interface Palette {
    variables: Record<VARIABLE_TYPE, VariableColor>;
    tokens: ColorTokens;
  }

  interface PaletteOptions {
    variables?: Palette["variables"];
    tokens?: ColorTokens;
  }
}

export {};
