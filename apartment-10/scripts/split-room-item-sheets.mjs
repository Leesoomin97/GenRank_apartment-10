import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const itemNames = {
  1: ["floor-01-dress", "floor-01-solid-soap", "floor-01-rattan-basket", "floor-01-plant", "floor-01-honey", "floor-01-travel-postcard"],
  2: ["floor-02-apron", "floor-02-hand-cream", "floor-02-stand-mixer", "floor-02-cookbook", "floor-02-butter", "floor-02-bakery-box"],
  3: ["floor-03-swimwear", "floor-03-sunscreen", "floor-03-action-camera", "floor-03-surfboard", "floor-03-sports-drink", "floor-03-beach-towel"],
  4: ["floor-04-activewear", "floor-04-lipstick", "floor-04-tumbler", "floor-04-yoga-mat", "floor-04-strawberry-smoothie", "floor-04-pilates-membership"],
  5: ["floor-05-knit-vest", "floor-05-lip-balm", "floor-05-fountain-pen", "floor-05-literature-book", "floor-05-teacup", "floor-05-lp"],
  7: ["floor-07-lace-blouse", "floor-07-sunscreen", "floor-07-silver-ring", "floor-07-dark-chocolate", "floor-07-mystery-novel", "floor-07-classical-ticket"],
  8: ["floor-08-party-dress", "floor-08-perfume", "floor-08-instant-camera", "floor-08-speaker", "floor-08-cocktail", "floor-08-travel-card"],
  9: ["floor-09-jacket", "floor-09-serum", "floor-09-handbag", "floor-09-english-book", "floor-09-lunchbox", "floor-09-hotel-key"],
  10: ["floor-10-shirt", "floor-10-shaver", "floor-10-watch", "floor-10-notebook", "floor-10-water", "floor-10-gym"],
};

for (const [floorText, names] of Object.entries(itemNames)) {
  const floor = floorText.padStart(2, "0");
  const sourcePath = path.join(root, "public", "assets", "rooms", floor, "item-sheet.png");
  const outputDir = path.join(root, "public", "assets", "rooms", floor, "items");
  await fs.mkdir(outputDir, { recursive: true });
  const source = sharp(sourcePath);
  const metadata = await source.metadata();
  if (metadata.width !== 1536 || metadata.height !== 1024) throw new Error(`${sourcePath} must be 1536x1024`);
  const { data, info } = await source.raw().toBuffer({ resolveWithObject: true });

  for (let index = 0; index < names.length; index += 1) {
    const cellLeft = (index % 3) * 512;
    const cellTop = Math.floor(index / 3) * 512;
    let minX = 512;
    let minY = 512;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < 512; y += 1) {
      for (let x = 0; x < 512; x += 1) {
        const alpha = data[((cellTop + y) * info.width + cellLeft + x) * info.channels + 3];
        if (alpha > 10) {
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
      }
    }
    if (maxX < 0) throw new Error(`${sourcePath} cell ${index + 1} is empty`);
    const left = Math.max(0, minX - 4);
    const top = Math.max(0, minY - 4);
    const width = Math.min(512 - left, maxX - left + 5);
    const height = Math.min(512 - top, maxY - top + 5);
    const outputPath = path.join(outputDir, `${names[index]}.png`);
    await sharp(sourcePath).extract({ left: cellLeft + left, top: cellTop + top, width, height }).png().toFile(outputPath);
    console.log(`${floor}F ${names[index]}.png ${width}x${height}`);
  }
}
