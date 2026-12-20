import { CustomEditor, CustomElement, CustomText, CustomRange } from "@models";

declare module "slate" {
  interface CustomTypes {
    Editor: CustomEditor;
    Element: CustomElement;
    Text: CustomText;
    Range: CustomRange;
  }
}
