
import sharp from "sharp";
import gifenc from "gifenc";

const { GIFEncoder, quantize, applyPalette } = gifenc;
import { writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();

const INPUT = path.join(ROOT, "assets", "cat", "cat.png");
const OUTPUT = path.join(ROOT, "dist");

const WIDTH = 320;
const HEIGHT = 240;

// Chaque rectangle correspond à une pose dans cat.png.
const walkingRegions = [
  { left: 245, top: 20, width: 300, height: 260 },
  { left: 550, top: 20, width: 300, height: 260 },
  { left: 855, top: 20, width: 300, height: 260 },
  { left: 1160, top: 20, width: 330, height: 260 },

  { left: 245, top: 290, width: 300, height: 260 },
  { left: 550, top: 290, width: 300, height: 260 },
  { left: 855, top: 290, width: 300, height: 260 },
  { left: 1160, top: 290, width: 330, height: 260 },
];

// Les quatre dernières poses montrent le chat endormi.
const sleepingRegions = [
  { left: 245, top: 815, width: 300, height: 205 },
  { left: 550, top: 815, width: 300, height: 205 },
  { left: 855, top: 815, width: 300, height: 205 },
  { left: 1160, top: 815, width: 330, height: 205 },
];


async function extractFrame(region) {
  const metadata = await sharp(INPUT).metadata();

  console.log("Découpe demandée :", region);

  if (
    region.left + region.width > metadata.width ||
    region.top + region.height > metadata.height
  ) {
    throw new Error(
      `Découpe hors limites : ${JSON.stringify(region)}`
    );
  }

  const { data, info } = await sharp(INPUT)
    .extract(region)
    .resize(WIDTH, HEIGHT, {
      fit: "contain",
      position: "centre",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = new Uint8Array(data);

  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i + 3] = pixels[i + 3] < 100 ? 0 : 255;
  }

  return {
    data: pixels,
    width: info.width,
    height: info.height,
  };
}


async function createGif(regions, filename, delay) {
  const frames = [];

  for (let i = 0; i < regions.length; i++) {
    const frame = await extractFrame(regions[i]);
    frames.push(frame);

    console.log(`Frame ${i + 1}/${regions.length} : ${filename}`);
  }

  // Une palette commune évite les changements de couleurs
  // entre les différentes images de l'animation.
  const allPixels = new Uint8Array(
    frames.reduce((sum, frame) => sum + frame.data.length, 0)
  );

  let offset = 0;

  for (const frame of frames) {
    allPixels.set(frame.data, offset);
    offset += frame.data.length;
  }

  const palette = quantize(allPixels, 256, {
    format: "rgba4444",
    oneBitAlpha: true,
  });

  const transparentIndex = palette.findIndex(
    (color) => color[3] === 0
  );

  if (transparentIndex === -1) {
    throw new Error("Impossible de trouver la couleur transparente.");
  }

  const gif = GIFEncoder();

  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];

    const indexedPixels = applyPalette(
      frame.data,
      palette,
      "rgba4444"
    );

    gif.writeFrame(
      indexedPixels,
      frame.width,
      frame.height,
      {
        palette,
        delay,
        repeat: 0,
        transparent: true,
        transparentIndex,
        dispose: 2,
      }
    );
  }

  gif.finish();

  const outputPath = path.join(OUTPUT, filename);
  await writeFile(outputPath, gif.bytes());

  console.log(`GIF créé : ${outputPath}`);
}

async function main() {
  await sharp(INPUT).metadata();

  console.log("Génération des animations du chat...");

  await createGif(
    walkingRegions,
    "cat-walking.gif",
    120
  );

  await createGif(
    sleepingRegions,
    "cat-sleeping.gif",
    550
  );

  console.log("Les deux GIF ont été générés !");
}

main().catch((error) => {
  console.error("Erreur :", error);
  process.exitCode = 1;
});
