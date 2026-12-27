import type { JSX, SVGProps } from "react";
import { SvgIcon, SvgIconProps } from "@mui/material";
import { ArrowBarLeft } from "pixelarticons/react/ArrowBarLeft.js";
import { ArrowBarRight } from "pixelarticons/react/ArrowBarRight.js";
import { ArrowLeft } from "pixelarticons/react/ArrowLeft.js";
import { Article } from "pixelarticons/react/Article.js";
import { BookOpen } from "pixelarticons/react/BookOpen.js";
import { Braces } from "pixelarticons/react/Braces.js";
import { Check } from "pixelarticons/react/Check.js";
import { Collapse } from "pixelarticons/react/Collapse.js";
import { Bulletlist } from "pixelarticons/react/Bulletlist.js";
import { ChevronDown } from "pixelarticons/react/ChevronDown.js";
import { ChevronLeft } from "pixelarticons/react/ChevronLeft.js";
import { ChevronRight } from "pixelarticons/react/ChevronRight.js";
import { Close } from "pixelarticons/react/Close.js";
import { CircleInfoSolid } from "pixelarticons/react/CircleInfoSolid.js";
import { Code } from "pixelarticons/react/Code.js";
import { Copy } from "pixelarticons/react/Copy.js";
import { Download } from "pixelarticons/react/Download.js";
import { Expand } from "pixelarticons/react/Expand.js";
import { ExternalLink } from "pixelarticons/react/ExternalLink.js";
import { Eye } from "pixelarticons/react/Eye.js";
import { GitBranch } from "pixelarticons/react/GitBranch.js";
import { Image } from "pixelarticons/react/Image.js";
import { Unlink } from "pixelarticons/react/Unlink.js";
import { Invert } from "pixelarticons/react/Invert.js";
import { Computer } from "pixelarticons/react/Computer.js";
import { Library } from "pixelarticons/react/Library.js";
import { Lightbulb } from "pixelarticons/react/Lightbulb.js";
import { LabelSolid } from "pixelarticons/react/LabelSolid.js";
import { Link } from "pixelarticons/react/Link.js";
import { Menu } from "pixelarticons/react/Menu.js";
import { Minus } from "pixelarticons/react/Minus.js";
import { Moon } from "pixelarticons/react/Moon.js";
import { MoreVertical } from "pixelarticons/react/MoreVertical.js";
import { Music } from "pixelarticons/react/Music.js";
import { Open } from "pixelarticons/react/Open.js";
import { Pencil } from "pixelarticons/react/Pencil.js";
import { Play } from "pixelarticons/react/Play.js";
import { Plus } from "pixelarticons/react/Plus.js";
import { PlusBox } from "pixelarticons/react/PlusBox.js";
import { QuoteTextInline } from "pixelarticons/react/QuoteTextInline.js";
import { Reload } from "pixelarticons/react/Reload.js";
import { Search } from "pixelarticons/react/Search.js";
import { SettingsCog } from "pixelarticons/react/SettingsCog.js";
import { SlidersHorizontal } from "pixelarticons/react/SlidersHorizontal.js";
import { Target } from "pixelarticons/react/Target.js";
import { Star } from "pixelarticons/react/Star.js";
import { Sun } from "pixelarticons/react/Sun.js";
import { TextAlignCenter } from "pixelarticons/react/TextAlignCenter.js";
import { TextAlignJustify } from "pixelarticons/react/TextAlignJustify.js";
import { TextAlignLeft } from "pixelarticons/react/TextAlignLeft.js";
import { TextAlignRight } from "pixelarticons/react/TextAlignRight.js";
import { Trash } from "pixelarticons/react/Trash.js";
import { Undo } from "pixelarticons/react/Undo.js";
import { Volume3 } from "pixelarticons/react/Volume3.js";
import { VolumeX } from "pixelarticons/react/VolumeX.js";
import { Zap } from "pixelarticons/react/Zap.js";

type PixelGlyph = (props: SVGProps<SVGSVGElement>) => JSX.Element;

/**
 * Glyphs sit on a 24-unit grid with 2-unit pixels; they render sharp at
 * 12/18/24/36 px on 2× displays (and 12/24 px on 1×).
 */
const pixelIcon = (Glyph: PixelGlyph, displayName: string) => {
  const Icon = (props: SvgIconProps) => (
    <SvgIcon
      component={Glyph}
      inheritViewBox
      shapeRendering="crispEdges"
      {...props}
    />
  );
  Icon.displayName = displayName;
  return Icon;
};

const customGlyph =
  (d: string): PixelGlyph =>
  (props) => (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d={d} />
    </svg>
  );

export const ArrowBarLeftIcon = pixelIcon(ArrowBarLeft, "ArrowBarLeftIcon");
export const ArrowBarRightIcon = pixelIcon(ArrowBarRight, "ArrowBarRightIcon");
export const ArrowLeftIcon = pixelIcon(ArrowLeft, "ArrowLeftIcon");
export const ArticleIcon = pixelIcon(Article, "ArticleIcon");
export const BookOpenIcon = pixelIcon(BookOpen, "BookOpenIcon");
export const BranchIcon = pixelIcon(GitBranch, "BranchIcon");
export const BracesIcon = pixelIcon(Braces, "BracesIcon");
export const BulletListIcon = pixelIcon(Bulletlist, "BulletListIcon");
export const CheckIcon = pixelIcon(Check, "CheckIcon");
export const ChevronDownIcon = pixelIcon(ChevronDown, "ChevronDownIcon");
export const ChevronLeftIcon = pixelIcon(ChevronLeft, "ChevronLeftIcon");
export const ChevronRightIcon = pixelIcon(ChevronRight, "ChevronRightIcon");
export const CircleInfoSolidIcon = pixelIcon(CircleInfoSolid, "CircleInfoSolidIcon");
export const CloseIcon = pixelIcon(Close, "CloseIcon");
export const CodeIcon = pixelIcon(Code, "CodeIcon");
export const CopyIcon = pixelIcon(Copy, "CopyIcon");
export const CollapseIcon = pixelIcon(Collapse, "CollapseIcon");
export const ComputerIcon = pixelIcon(Computer, "ComputerIcon");
export const ContrastIcon = pixelIcon(Invert, "ContrastIcon");
export const DownloadIcon = pixelIcon(Download, "DownloadIcon");
export const ExpandIcon = pixelIcon(Expand, "ExpandIcon");
export const ExternalLinkIcon = pixelIcon(ExternalLink, "ExternalLinkIcon");
export const EyeIcon = pixelIcon(Eye, "EyeIcon");
export const FolderOpenIcon = pixelIcon(Open, "FolderOpenIcon");
export const ImageIcon = pixelIcon(Image, "ImageIcon");
export const LinkIcon = pixelIcon(Link, "LinkIcon");
export const TagIcon = pixelIcon(LabelSolid, "TagIcon");
export const UnlinkIcon = pixelIcon(Unlink, "UnlinkIcon");
export const LibraryIcon = pixelIcon(Library, "LibraryIcon");
export const LightbulbIcon = pixelIcon(Lightbulb, "LightbulbIcon");
export const MenuIcon = pixelIcon(Menu, "MenuIcon");
export const MinusIcon = pixelIcon(Minus, "MinusIcon");
export const MoonIcon = pixelIcon(Moon, "MoonIcon");
export const MoreVerticalIcon = pixelIcon(MoreVertical, "MoreVerticalIcon");
export const MusicIcon = pixelIcon(Music, "MusicIcon");
export const PencilIcon = pixelIcon(Pencil, "PencilIcon");
export const PlayIcon = pixelIcon(Play, "PlayIcon");
export const PlusIcon = pixelIcon(Plus, "PlusIcon");
export const PlusBoxIcon = pixelIcon(PlusBox, "PlusBoxIcon");
export const PortalIcon = pixelIcon(Target, "PortalIcon");
export const QuoteIcon = pixelIcon(QuoteTextInline, "QuoteIcon");
export const ReloadIcon = pixelIcon(Reload, "ReloadIcon");
export const SearchIcon = pixelIcon(Search, "SearchIcon");
export const SettingsIcon = pixelIcon(SettingsCog, "SettingsIcon");
export const SlidersIcon = pixelIcon(SlidersHorizontal, "SlidersIcon");
export const StarIcon = pixelIcon(Star, "StarIcon");
export const SunIcon = pixelIcon(Sun, "SunIcon");
export const AlignCenterIcon = pixelIcon(TextAlignCenter, "AlignCenterIcon");
export const AlignJustifyIcon = pixelIcon(TextAlignJustify, "AlignJustifyIcon");
export const AlignLeftIcon = pixelIcon(TextAlignLeft, "AlignLeftIcon");
export const AlignRightIcon = pixelIcon(TextAlignRight, "AlignRightIcon");
export const TrashIcon = pixelIcon(Trash, "TrashIcon");
export const UndoIcon = pixelIcon(Undo, "UndoIcon");
export const StopIcon = pixelIcon(customGlyph("M6 6h12v12h-12z"), "StopIcon");
export const VolumeIcon = pixelIcon(Volume3, "VolumeIcon");
export const VolumeMutedIcon = pixelIcon(VolumeX, "VolumeMutedIcon");
export const ZapIcon = pixelIcon(Zap, "ZapIcon");

// Drawn for Sequill: the free pixelarticons set has no equivalent.
export const AssetsIcon = pixelIcon(
  customGlyph(
    "M4 2h14v2h-14zM2 4h2v12h-2zM18 4h2v4h-2zM10 6h2v2h-2zM6 10h2v2h-2zM14 10h8v2h-8zM4 12h2v2h-2zM8 12h2v2h-2zM14 12h2v8h-2zM20 12h2v6h-2zM4 16h6v2h-6zM18 16h2v2h-2zM12 18h2v2h-2z",
  ),
  "AssetsIcon",
);
export const BoldIcon = pixelIcon(
  customGlyph(
    "M4 2h12v2h-12zM4 4h4v2h-4zM14 4h4v2h-4zM4 6h4v2h-4zM14 6h4v2h-4zM4 8h4v2h-4zM14 8h4v2h-4zM4 10h12v2h-12zM4 12h4v2h-4zM16 12h4v2h-4zM4 14h4v2h-4zM16 14h4v2h-4zM4 16h4v2h-4zM16 16h4v2h-4zM4 18h14v2h-14z",
  ),
  "BoldIcon",
);
export const BullseyeIcon = pixelIcon(
  customGlyph(
    "M6 0h12v2h-12zM4 2h2v2h-2zM18 2h2v2h-2zM2 4h2v2h-2zM8 4h8v2h-8zM20 4h2v2h-2zM0 6h2v12h-2zM6 6h2v2h-2zM16 6h2v2h-2zM22 6h2v12h-2zM4 8h2v8h-2zM10 8h4v2h-4zM18 8h2v8h-2zM8 10h8v4h-8zM10 14h4v2h-4zM6 16h2v2h-2zM16 16h2v2h-2zM2 18h2v2h-2zM8 18h8v2h-8zM20 18h2v2h-2zM4 20h2v2h-2zM18 20h2v2h-2zM6 22h12v2h-12z",
  ),
  "BullseyeIcon",
);
export const CircleAlertSolidIcon = pixelIcon(
  customGlyph(
    "M8 0h8v2h-8zM4 2h16v2h-16zM2 4h8v4h-8zM14 4h8v4h-8zM0 8h10v6h-10zM14 8h10v6h-10zM0 14h24v2h-24zM2 16h8v4h-8zM14 16h8v4h-8zM4 20h16v2h-16zM8 22h8v2h-8z",
  ),
  "CircleAlertSolidIcon",
);
export const CircleCheckSolidIcon = pixelIcon(
  customGlyph(
    "M8 0h8v2h-8zM4 2h16v2h-16zM2 4h20v4h-20zM0 8h16v2h-16zM20 8h4v2h-4zM0 10h14v2h-14zM18 10h6v2h-6zM0 12h4v2h-4zM8 12h4v2h-4zM16 12h8v2h-8zM0 14h6v2h-6zM14 14h10v2h-10zM2 16h6v2h-6zM12 16h10v2h-10zM2 18h20v2h-20zM4 20h16v2h-16zM8 22h8v2h-8z",
  ),
  "CircleCheckSolidIcon",
);
/** A page with a folded corner and two lines: a canvas comment. */
export const CommentIcon = pixelIcon(
  customGlyph(
    "M0 0h16v2h-16zM0 2h2v20h-2zM0 22h24v2h-24zM22 8h2v14h-2zM16 2h2v2h-2zM18 4h2v2h-2zM20 6h2v2h-2zM14 2h2v8h-2zM16 8h6v2h-6zM4 12h14v2h-14zM4 16h10v2h-10z",
  ),
  "CommentIcon",
);
export const DiamondSolidIcon = pixelIcon(
  customGlyph(
    "M10 0h4v2h-4zM8 2h8v2h-8zM6 4h12v2h-12zM4 6h16v2h-16zM2 8h20v2h-20zM0 10h24v4h-24zM2 14h20v2h-20zM4 16h16v2h-16zM6 18h12v2h-12zM8 20h8v2h-8zM10 22h4v2h-4z",
  ),
  "DiamondSolidIcon",
);
export const DicesSolidIcon = pixelIcon(
  customGlyph(
    "M12 0h10v2h-10zM10 2h14v2h-14zM10 4h4v2h-4zM16 4h2v2h-2zM20 4h4v2h-4zM10 6h14v2h-14zM16 8h8v4h-8zM2 10h10v2h-10zM0 12h14v2h-14zM16 12h6v2h-6zM0 14h8v2h-8zM10 14h4v2h-4zM0 16h14v2h-14zM0 18h4v2h-4zM6 18h8v2h-8zM0 20h14v2h-14zM2 22h10v2h-10z",
  ),
  "DicesSolidIcon",
);
export const DragIndicatorIcon = pixelIcon(
  customGlyph(
    "M6 2h4v2h-4zM14 2h4v2h-4zM6 4h4v2h-4zM14 4h4v2h-4zM6 10h4v2h-4zM14 10h4v2h-4zM6 12h4v2h-4zM14 12h4v2h-4zM6 18h4v2h-4zM14 18h4v2h-4zM6 20h4v2h-4zM14 20h4v2h-4z",
  ),
  "DragIndicatorIcon",
);
export const ItalicIcon = pixelIcon(
  customGlyph(
    "M10 2h10v2h-10zM14 4h2v2h-2zM12 6h4v2h-4zM12 8h2v2h-2zM10 10h4v2h-4zM10 12h2v2h-2zM8 14h4v2h-4zM8 16h2v2h-2zM4 18h10v2h-10z",
  ),
  "ItalicIcon",
);
export const MouseSolidIcon = pixelIcon(
  customGlyph(
    "M6 0h4v2h-4zM12 0h4v2h-4zM4 2h6v2h-6zM12 2h6v2h-6zM2 4h8v4h-8zM12 4h8v4h-8zM2 8h18v12h-18zM4 20h14v2h-14zM6 22h10v2h-10z",
  ),
  "MouseSolidIcon",
);
export const NumberedListIcon = pixelIcon(
  customGlyph(
    "M2 2h2v2h-2zM0 4h4v2h-4zM10 4h12v2h-12zM2 6h2v2h-2zM2 8h2v2h-2zM0 10h6v2h-6zM0 14h4v2h-4zM4 16h2v2h-2zM10 16h12v2h-12zM2 18h2v2h-2zM0 20h6v2h-6z",
  ),
  "NumberedListIcon",
);
export const PlaySolidIcon = pixelIcon(
  customGlyph(
    "M7 3h2v2h-2zM7 5h4v2h-4zM7 7h6v2h-6zM7 9h8v2h-8zM7 11h10v2h-10zM7 13h8v2h-8zM7 15h6v2h-6zM7 17h4v2h-4zM7 19h2v2h-2z",
  ),
  "PlaySolidIcon",
);
export const ResizeCornerIcon = pixelIcon(
  customGlyph(
    "M4 4h16v2h-16zM6 6h14v2h-14zM8 8h12v2h-12zM10 10h10v2h-10zM12 12h8v2h-8zM14 14h6v2h-6zM16 16h4v2h-4zM18 18h2v2h-2z",
  ),
  "ResizeCornerIcon",
);
export const SitemapIcon = pixelIcon(
  customGlyph(
    "M7 1h10v2h-10zM7 3h2v4h-2zM15 3h2v4h-2zM7 7h10v2h-10zM11 9h2v2h-2zM5 11h14v2h-14zM5 13h2v2h-2zM17 13h2v2h-2zM1 15h10v2h-10zM13 15h10v2h-10zM1 17h2v4h-2zM9 17h2v4h-2zM13 17h2v4h-2zM21 17h2v4h-2zM1 21h10v2h-10zM13 21h10v2h-10z",
  ),
  "SitemapIcon",
);
export const SkipForwardSolidIcon = pixelIcon(
  customGlyph(
    "M4 3h4v2h-4zM18 3h2v18h-2zM4 5h6v2h-6zM4 7h8v2h-8zM4 9h10v2h-10zM4 11h12v2h-12zM4 13h10v2h-10zM4 15h8v2h-8zM4 17h6v2h-6zM4 19h4v2h-4z",
  ),
  "SkipForwardSolidIcon",
);
export const SquareSolidIcon = pixelIcon(
  customGlyph(
    "M4 2h16v2h-16zM2 4h20v16h-20zM4 20h16v2h-16z",
  ),
  "SquareSolidIcon",
);
export const StarSolidIcon = pixelIcon(
  customGlyph(
    "M11 1h2v2h-2zM9 3h6v4h-6zM1 7h22v4h-22zM3 11h18v2h-18zM5 13h14v3h-14zM3 16h18v2h-18zM3 18h7v2h-7zM14 18h7v2h-7zM3 20h5v2h-5zM16 20h5v2h-5z",
  ),
  "StarSolidIcon",
);
export const StrikethroughIcon = pixelIcon(
  customGlyph(
    "M6 2h12v2h-12zM4 4h4v2h-4zM16 4h4v2h-4zM4 6h4v2h-4zM6 8h8v2h-8zM2 10h20v2h-20zM16 12h4v2h-4zM4 14h4v2h-4zM16 14h4v2h-4zM6 16h12v2h-12z",
  ),
  "StrikethroughIcon",
);
export const TextCursorInputGlyphIcon = pixelIcon(
  customGlyph(
    "M4 2h4v2h-4zM10 2h4v2h-4zM8 4h2v16h-2zM0 6h6v12h-6zM12 6h12v12h-12zM4 20h4v2h-4zM10 20h4v2h-4z",
  ),
  "TextCursorInputGlyphIcon",
);
export const UnderlineIcon = pixelIcon(
  customGlyph(
    "M4 2h4v12h-4zM16 2h4v12h-4zM6 14h12v2h-12zM4 18h16v2h-16z",
  ),
  "UnderlineIcon",
);
export const WarningDiamondSolidIcon = pixelIcon(
  customGlyph(
    "M10 0h4v2h-4zM8 2h8v2h-8zM6 4h4v2h-4zM14 4h4v2h-4zM4 6h6v2h-6zM14 6h6v2h-6zM2 8h8v2h-8zM14 8h8v2h-8zM0 10h10v4h-10zM14 10h10v4h-10zM2 14h20v2h-20zM4 16h6v2h-6zM14 16h6v2h-6zM6 18h4v2h-4zM14 18h4v2h-4zM8 20h8v2h-8zM10 22h4v2h-4z",
  ),
  "WarningDiamondSolidIcon",
);
