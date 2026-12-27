import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const source = path.join(root, "public/assets/rooms/06/item-sheet.png");
const destination = path.join(root, "public/assets/rooms/06/items");
const names = [
  "hair-wax",
  "coding-book",
  "coffee-beans",
  "keyboard",
  "check-shirt",
  "coworking-card",
];
const cellSize = 512;
const alphaCutoff = 16;
const padding = 4;

const { data, info } = await sharp(source)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

if (info.width !== 1536 || info.height !== 1024 || info.channels !== 4) {
  throw new Error("Unexpected room 06 item-sheet dimensions or channels");
}

await mkdir(destination, { recursive: true });

for (let index = 0; index < names.length; index += 1) {
  const cellX = (index % 3) * cellSize;
  const cellY = Math.floor(index / 3) * cellSize;
  let left = cellSize;
  let top = cellSize;
  let right = -1;
  let bottom = -1;

  for (let y = 0; y < cellSize; y += 1) {
    for (let x = 0; x < cellSize; x += 1) {
      const offset = ((cellY + y) * info.width + cellX + x) * 4;
      if (data[offset + 3] < alphaCutoff) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }

  if (right < left || bottom < top) throw new Error(`No pixels found for ${names[index]}`);
  left = Math.max(0, left - padding);
  top = Math.max(0, top - padding);
  right = Math.min(cellSize - 1, right + padding);
  bottom = Math.min(cellSize - 1, bottom + padding);
  const width = right - left + 1;
  const height = bottom - top + 1;
  const pixels = Buffer.alloc(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const sourceOffset = ((cellY + top + y) * info.width + cellX + left + x) * 4;
      const targetOffset = (y * width + x) * 4;
      if (data[sourceOffset + 3] < alphaCutoff) continue;
      data.copy(pixels, targetOffset, sourceOffset, sourceOffset + 4);
    }
  }

  await sharp(pixels, { raw: { width, height, channels: 4 } })
    .png()
    .toFile(path.join(destination, `${names[index]}.png`));
  process.stdout.write(`${names[index]}: ${width}x${height}\n`);
}
