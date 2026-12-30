/**
 * Generates icon assets from the pixel grids in scripts/icon-pixels.mjs:
 *   - assets/icons/icon.icon         (macOS 26 app icon, compiled by Electron Packager)
 *   - assets/icons/icon.icns         (app icon before macOS 26, and the DMG's)
 *   - assets/icons/icon.ico          (Windows app icon, via png-to-ico)
 *   - public/icon-<colorMode>.png    (1024x1024 per colour mode, swapped at runtime)
 *   - public/dock-<colorMode>.png    (the same, for the macOS Dock)
 *   - assets/icons/document.icns     (macOS story file icon)
 *   - assets/icons/document.ico      (Windows story file icon)
 *   - src/sequill-icon.ts            (tab icon of stories without their own)
 *
 * Every output is an integer multiple of its grid so pixels stay sharp.
 *
 * Usage: node scripts/generate-icons.mjs
 * Requires: npm install --save-dev @resvg/resvg-js png-to-ico
 */

import { Resvg } from "@resvg/resvg-js";
import pngToIco from "png-to-ico";
import { writeFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import {
  DOCUMENT_GRID_16,
  DOCUMENT_GRID_32,
  DOCUMENT_PALETTE,
  GRID_16,
  GRID_32,
  PALETTES,
} from "./icon-pixels.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const composerDir = join(root, "assets/icons/icon.icon");

mkdirSync(join(composerDir, "Assets"), { recursive: true });

function toRects(grid, palette) {
  const rects = [];
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const key = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === key) end++;
      if (key !== " " && palette[key]) {
        rects.push(
          `<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${palette[key]}"/>`,
        );
      }
      x = end;
    }
  });
  return `<g shape-rendering="crispEdges">${rects.join("")}</g>`;
}

const toSvg = (size, content) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${content}</svg>`;

const svgToPng = (svg, size) =>
  new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng();

function renderPng(grid, mode, size) {
  return renderPalettePng(grid, PALETTES[mode], size);
}

function renderPalettePng(grid, palette, size) {
  if (size % grid.length !== 0) {
    throw new Error(`${size}px is not a multiple of the ${grid.length}px grid`);
  }
  return svgToPng(toSvg(grid.length, toRects(grid, palette)), size);
}

/** The drawing without its tile, `pixel` px to a grid pixel, centred in `size`. */
function centredArtwork(grid, mode, size, pixel) {
  const offset = (size - grid.length * pixel) / 2;
  const rects = toRects(grid, { ...PALETTES[mode], ".": undefined });
  return `<g transform="translate(${offset} ${offset}) scale(${pixel})">${rects}</g>`;
}

/** Apple's continuous-corner rounded square, `size` wide, from its icon template. */
function macTilePath(size) {
  const r = size * (185.4 / 824);
  const corner = [
    [1.52866483, 0], [1.08849323, 0], [0.86840689, 0], [0.63149399, 0.074911],
    [0.37282392, 0.16905899], [0.16905899, 0.37282392], [0.074911, 0.63149399],
    [0, 0.86840689], [0, 1.08849323], [0, 1.52866483],
  ];
  const turns = [
    ([x, y]) => [size - x * r, y * r],
    ([x, y]) => [size - y * r, size - x * r],
    ([x, y]) => [x * r, size - y * r],
    ([x, y]) => [y * r, x * r],
  ];
  const d = turns.map((turn) => {
    const [start, ...curves] = corner.map((point) => turn(point).join(" "));
    return `L${start}C${curves.join(" ")}`;
  });
  return `M${d.join("").slice(1)}Z`;
}

/**
 * The app icon in Apple's shape and margins (824 of 1024). Slots up to 64px have a slightly larger
 * tile, because the drawing has no smaller whole-pixel size that fits.
 */
function renderMacPng(grid, mode, size) {
  const isSmall = size <= 64;
  const tile = isSmall ? size * (28 / 32) : size * (824 / 1024);
  const pixel = isSmall ? size / grid.length : Math.floor(tile / grid.length);
  const offset = (size - tile) / 2;
  return svgToPng(
    toSvg(
      size,
      `<path transform="translate(${offset} ${offset})" d="${macTilePath(tile)}" fill="${PALETTES[mode]["."]}"/>` +
        centredArtwork(grid, mode, size, pixel),
    ),
    size,
  );
}

// 16pt slots (including 16@2x) and 48px use the simplified drawing; 48 is not a
// multiple of 32.
const gridFor = (slot) => (slot === 16 || slot === 48 ? GRID_16 : GRID_32);

for (const mode of Object.keys(PALETTES)) {
  writeFileSync(join(root, `public/icon-${mode}.png`), renderPng(GRID_32, mode, 1024));
  writeFileSync(join(root, `public/dock-${mode}.png`), renderMacPng(GRID_32, mode, 1024));
  console.log(`  ✓ public/icon-${mode}.png, public/dock-${mode}.png`);
}

const toComposerColor = (hex) =>
  `srgb:${[1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(5)).join(",")},1.00000`;

// The layer fills the tile, so 31px here matches 25px in the 824px tile of the other macOS icons.
writeFileSync(
  join(composerDir, "Assets/artwork.png"),
  svgToPng(toSvg(1024, centredArtwork(GRID_32, "dark", 1024, 31)), 1024),
);
writeFileSync(
  join(composerDir, "icon.json"),
  `${JSON.stringify(
    {
      fill: { solid: toComposerColor(PALETTES.dark["."]) },
      groups: [
        {
          layers: [{ glass: false, "image-name": "artwork.png", name: "artwork" }],
          shadow: { kind: "none", opacity: 0.5 },
          specular: false,
          translucency: { enabled: false, value: 0.5 },
        },
      ],
      "supported-platforms": { squares: ["macOS"] },
    },
    null,
    2,
  )}\n`,
);
console.log("  ✓ assets/icons/icon.icon");

const icoSizes = [16, 32, 48, 64, 128, 256];
const ico = await pngToIco(icoSizes.map((s) => renderPng(gridFor(s), "dark", s)));
writeFileSync(join(root, "assets/icons/icon.ico"), ico);
console.log("  ✓ assets/icons/icon.ico");

/**
 * An .icns of PNG entries, which macOS has read since 10.7: an `icns` header, then each entry's
 * four-letter type, its length with its own header, and the PNG.
 */
function toIcns(entries) {
  const chunks = entries.map(([type, png]) => {
    const header = Buffer.alloc(8);
    header.write(type, 0, "ascii");
    header.writeUInt32BE(png.length + 8, 4);
    return Buffer.concat([header, png]);
  });
  const header = Buffer.alloc(8);
  header.write("icns", 0, "ascii");
  header.writeUInt32BE(8 + chunks.reduce((sum, chunk) => sum + chunk.length, 0), 4);
  return Buffer.concat([header, ...chunks]);
}

// The types iconutil writes for an iconset's slots: 16 and 32 point at 1x and 2x, and so on.
const icnsTypes = [
  ["icp4", 16], ["ic11", 32, 16], ["icp5", 32], ["ic12", 64], ["ic07", 128], ["ic13", 256],
  ["ic08", 256], ["ic14", 512], ["ic09", 512], ["ic10", 1024],
];
writeFileSync(
  join(root, "assets/icons/icon.icns"),
  toIcns(
    icnsTypes.map(([type, size, slot]) => [type, renderMacPng(gridFor(slot ?? size), "dark", size)]),
  ),
);
console.log("  ✓ assets/icons/icon.icns");

const documentPng = (size) =>
  renderPalettePng(
    size === 16 || size === 48 ? DOCUMENT_GRID_16 : DOCUMENT_GRID_32,
    DOCUMENT_PALETTE,
    size,
  );

writeFileSync(
  join(root, "assets/icons/document.icns"),
  toIcns(icnsTypes.map(([type, size]) => [type, documentPng(size)])),
);
console.log("  ✓ assets/icons/document.icns");

writeFileSync(
  join(root, "assets/icons/document.ico"),
  await pngToIco(icoSizes.map(documentPng)),
);
console.log("  ✓ assets/icons/document.ico");

writeFileSync(
  join(root, "src/sequill-icon.ts"),
  `// Generated by scripts/generate-icons.mjs.\nexport const SEQUILL_ICON =\n  "data:image/png;base64,${renderPng(GRID_16, "dark", 32).toString("base64")}";\n`,
);
console.log("  ✓ src/sequill-icon.ts");

console.log("\nDone.");
