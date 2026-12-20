import { SvgIconProps } from "@mui/material";
import { NodeGlyph } from "@utils";
import {
  ArrowBarLeftIcon,
  ArrowBarRightIcon,
  BullseyeIcon,
  DiamondSolidIcon,
  DicesSolidIcon,
  MouseSolidIcon,
  PlaySolidIcon,
  SkipForwardSolidIcon,
  SquareSolidIcon,
  TextCursorInputGlyphIcon,
} from "../icons";

const ICONS: Record<NodeGlyph, React.FC<SvgIconProps>> = {
  start: PlaySolidIcon,
  end: SquareSolidIcon,
  fork: DiamondSolidIcon,
  random: DicesSolidIcon,
  portal: BullseyeIcon,
  entry: ArrowBarRightIcon,
  exit: ArrowBarLeftIcon,
  text: TextCursorInputGlyphIcon,
  choice: MouseSolidIcon,
  auto: SkipForwardSolidIcon,
};

export interface NodeKindIconProps extends Omit<SvgIconProps, "fontSize"> {
  glyph: NodeGlyph;
}

export const NodeKindIcon: React.FC<NodeKindIconProps> = ({ glyph, sx, ...props }) => {
  const Icon = ICONS[glyph];
  return <Icon aria-hidden {...props} sx={[{ fontSize: "12px" }, ...(Array.isArray(sx) ? sx : [sx])]} />;
};
