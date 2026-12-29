/**
 * Pixel source for the app icon: a top-down square ink bottle with a quill
 * resting across its neck, forming a Q.
 *
 * Each character is one pixel; a space is transparent (the tile's stepped
 * corners, which the macOS icons replace with Apple's shape). Keys:
 *   .  background        W  bottle wall       B  shoulder bevel
 *   L  neck lip          k  ink               c  ink glint
 *   n  nib               Y  vane / shaft      r  rachis
 *   o  quill outline over bottle lines
 *   p  quill outline over background
 *   q  quill outline over ink
 *
 * GRID_16 is a separate drawing for 16px slots, not a downscale of GRID_32.
 */

export const GRID_32 = [
  "     ......................     ",
  "   ..........................   ",
  "  ............................  ",
  " .............................. ",
  " .....WWWWWWWWWWWWWWWW......... ",
  ".....W................W.........",
  "....W.B..............B.W........",
  "....W..B............B..W........",
  "....W...B...LLLL...B...W........",
  "....W....BLLLLLLLLB....W........",
  "....W....LLLkkkkLLL....W........",
  "....W....LLcckkkkLL....W........",
  "....W...LLkckkkkkkLL...W........",
  "....W...LLkkkkqqkkLL...W........",
  "....W...LLkkkqnnqkLL...W........",
  "....W...LLkkkqnnnqLL...W........",
  "....W....LLkkkqnnno....W........",
  "....W....LLLkkkqnYYp...W........",
  "....W....BLLLLLLoYYYpppop.......",
  "....W...B...LLLL.pYrYYYYYp......",
  "....W..B..........pYrYYYYYp.....",
  "....W.B...........pYYrYYYppp....",
  ".....W.............pYYrYYYYYp...",
  "......WWWWWWWWWWWWWoYYYrYYYYp...",
  "....................pYYYrYYYp...",
  ".....................pYYYrYYYp..",
  "......................ppYYrYYp..",
  " .......................pYYrYp. ",
  " ........................ppYrp. ",
  "  .........................pp.  ",
  "   ..........................   ",
  "     ......................     ",
];

export const GRID_16 = [
  "  ............  ",
  " .............. ",
  "...WWWWWWWW.....",
  "..W........W....",
  "..W..LLLL..W....",
  "..W.LLkkLL.W....",
  "..W.LkcqqL.W....",
  "..W.LkqnnopW....",
  "..W.LLqnYYYop...",
  "..W..LLoorYYYp..",
  "..W.....pYrYYYp.",
  "...WWWWWWoYrYYp.",
  "..........pYrYp.",
  "...........pYrp.",
  " ...........pp. ",
  "  ............  ",
];

export const PALETTES = {
  dark: {
    ".": "#1c1c1c", W: "#e4e4e0", B: "#9a9a94", L: "#e4e4e0",
    k: "#1f2f8f", c: "#7c94f2", n: "#e4e4e0", Y: "#f5d547", r: "#fff4bf",
    o: "#1c1c1c", p: "#1c1c1c", q: "#111a55",
  },
  light: {
    ".": "#f5f4f0", W: "#1b1b1b", B: "#62625c", L: "#1b1b1b",
    k: "#2f4bc4", c: "#ffffff", n: "#ffffff", Y: "#ffe066", r: "#8a5a00",
    o: "#1b1b1b", p: "#1b1b1b", q: "#1b1b1b",
  },
  "high-contrast": {
    ".": "#000000", W: "#ffffff", B: "#ffffff", L: "#ffffff",
    k: "#000000", c: "#4fd1d9", n: "#ffffff", Y: "#f5d547", r: "#ffffff",
    o: "#000000", p: "#000000", q: "#000000",
  },
};


/**
 * Pixel source for the document icon of a saved story (.sequill): a page with
 * a folded corner holding the app icon's ink and quill, drawn at a size of its
 * own, in the light icon's colours.
 *
 * Keys:
 *   #  outline       .  page       f  fold
 *   k  ink           n  nib and glint
 *   Y  vane          r  rachis
 *
 * Like the app icon, DOCUMENT_GRID_16 is its own drawing for 16px slots.
 */

export const DOCUMENT_GRID_32 = [
  "                                ",
  "    ##################          ",
  "    #................##         ",
  "    #................#f#        ",
  "    #................#ff#       ",
  "    #................#fff#      ",
  "    #................#ffff#     ",
  "    #................#######    ",
  "    #......................#    ",
  "    #......................#    ",
  "    #......................#    ",
  "    #......####............#    ",
  "    #....##kkkk##..........#    ",
  "    #....#nnkkkk#..........#    ",
  "    #...#knkkkkkk#.........#    ",
  "    #...#kkkk##kk#.........#    ",
  "    #...#kkk#nn#k#.........#    ",
  "    #...#kkk#nnn##.........#    ",
  "    #....#kkk#nnn#Y#.......#    ",
  "    #....##kkk#nYYY#.......#    ",
  "    #......#####YrYY#......#    ",
  "    #...........#YrYYY#....#    ",
  "    #...........#YYrYYY#...#    ",
  "    #............#YYrYY#...#    ",
  "    #.............#YYrY#...#    ",
  "    #..............##Yr#...#    ",
  "    #................##....#    ",
  "    #......................#    ",
  "    #......................#    ",
  "    #......................#    ",
  "    ########################    ",
  "                                ",
];

export const DOCUMENT_GRID_16 = [
  "  ########      ",
  "  #......##     ",
  "  #......#f#    ",
  "  #......#ff#   ",
  "  #......#####  ",
  "  #..........#  ",
  "  #..###.....#  ",
  "  #.#kkk#....#  ",
  "  #.#k#nY#...#  ",
  "  #..##YrY#..#  ",
  "  #....#Yr#..#  ",
  "  #.....##...#  ",
  "  #..........#  ",
  "  #..........#  ",
  "  #..........#  ",
  "  ############  ",
];

/** The document icon's colours; it's the same in every colour mode. */
export const DOCUMENT_PALETTE = {
  "#": "#1b1b1b", ".": "#f5f4f0", f: "#d6d5ce",
  k: "#2f4bc4", n: "#ffffff", Y: "#ffe066", r: "#8a5a00",
};
