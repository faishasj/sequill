/**
 * Generates icon assets from the pixel grids in scripts/icon-pixels.mjs:
 *   - assets/icons/icon.iconset/*    (macOS iconset PNGs, dark)
 *   - assets/icons/icon.icns         (macOS app icon, via iconutil)
 *   - assets/icons/icon.ico          (Windows app icon, via png-to-ico)
 *   - public/icon-<colorMode>.png    (1024x1024 per colour mode, swapped at runtime)
 *   - assets/icons/document.icns     (macOS story file icon, written directly, so no iconutil)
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
import { execSync } from "child_process";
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
const iconsetDir = join(root, "assets/icons/icon.iconset");

mkdirSync(iconsetDir, { recursive: true });

function toSvg(grid, palette) {
  const rects = [];
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const key = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === key) end++;
      if (key !== " ") {
        rects.push(
          `<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${palette[key]}"/>`,
        );
      }
      x = end;
    }
  });
  const n = grid.length;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges">${rects.join("")}</svg>`;
}

function renderPng(grid, mode, size) {
  return renderPalettePng(grid, PALETTES[mode], size);
}

function renderPalettePng(grid, palette, size) {
  if (size % grid.length !== 0) {
    throw new Error(`${size}px is not a multiple of the ${grid.length}px grid`);
  }
  const resvg = new Resvg(toSvg(grid, palette), {
    fitTo: { mode: "width", value: size },
    shapeRendering: 1,
  });
  return resvg.render().asPng();
}

// 16pt slots (including 16@2x) and 48px use the simplified drawing; 48 is not a
// multiple of 32.
const gridFor = (slot) => (slot === 16 || slot === 48 ? GRID_16 : GRID_32);

const iconset = [
  { file: "icon_16x16.png",      size: 16,   slot: 16 },
  { file: "icon_16x16@2x.png",   size: 32,   slot: 16 },
  { file: "icon_32x32.png",      size: 32   },
  { file: "icon_32x32@2x.png",   size: 64   },
  { file: "icon_128x128.png",    size: 128  },
  { file: "icon_128x128@2x.png", size: 256  },
  { file: "icon_256x256.png",    size: 256  },
  { file: "icon_256x256@2x.png", size: 512  },
  { file: "icon_512x512.png",    size: 512  },
  { file: "icon_512x512@2x.png", size: 1024 },
];

for (const { file, size, slot } of iconset) {
  writeFileSync(join(iconsetDir, file), renderPng(gridFor(slot ?? size), "dark", size));
  console.log(`  ✓ icon.iconset/${file}`);
}

for (const mode of Object.keys(PALETTES)) {
  writeFileSync(join(root, `public/icon-${mode}.png`), renderPng(GRID_32, mode, 1024));
  console.log(`  ✓ public/icon-${mode}.png`);
}

try {
  execSync(
    `iconutil -c icns "${iconsetDir}" -o "${join(root, "assets/icons/icon.icns")}"`,
    { stdio: "inherit" }
  );
  console.log("  ✓ assets/icons/icon.icns");
} catch {
  console.warn("  ⚠ iconutil not available — skipping .icns (macOS only)");
}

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

const documentPng = (size) =>
  renderPalettePng(
    size === 16 || size === 48 ? DOCUMENT_GRID_16 : DOCUMENT_GRID_32,
    DOCUMENT_PALETTE,
    size,
  );

// The types iconutil writes for an iconset's slots: 16 and 32 point at 1x and 2x, and so on.
const icnsTypes = [
  ["icp4", 16], ["ic11", 32], ["icp5", 32], ["ic12", 64], ["ic07", 128], ["ic13", 256],
  ["ic08", 256], ["ic14", 512], ["ic09", 512], ["ic10", 1024],
];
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
