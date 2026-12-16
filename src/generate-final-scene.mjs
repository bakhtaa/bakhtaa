
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { chromium } from "playwright";
import gifenc from "gifenc";
import { fileURLToPath } from "node:url";

const { GIFEncoder, quantize, applyPalette } = gifenc;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, "..");

const INPUT_SVG = path.join(
  root,
  "dist",
  "telescope-galaxies-animated.svg"
);

const WALKING_GIF = path.join(root, "dist", "cat-walking.gif");
const SLEEPING_GIF = path.join(root, "dist", "cat-sleeping.gif");

const OUTPUT = path.join(
  root,
  "dist",
  "telescope-with-cat.gif"
);

// Résolution finale : moitié de la résolution SVG originale.
const WIDTH = 900;
const HEIGHT = 725;

const FPS = 8;
const TOTAL_DURATION = 29;
const TOTAL_FRAMES = FPS * TOTAL_DURATION;

const WALKING_WIDTH = 130;
const WALKING_HEIGHT = 98;

const SLEEPING_WIDTH = 150;
const SLEEPING_HEIGHT = 113;

// --------------------------------------------------
// 1. Charger les frames des GIF du chat
// --------------------------------------------------


async function loadGifFrames(file, targetWidth, targetHeight) {
  const metadata = await sharp(file, {
    animated: true,
  }).metadata();

  const frames = [];

  console.log(
    `Lecture de ${path.basename(file)} :`,
    `${metadata.pages} frames`,
    `(${metadata.width} × ${metadata.pageHeight})`
  );

  for (let i = 0; i < metadata.pages; i++) {
    // On demande directement à Sharp une seule page du GIF.
    // Plus besoin d'utiliser extract() avec des coordonnées.
    const frame = await sharp(file, {
      page: i,
      pages: 1,
    })
      .resize(targetWidth, targetHeight, {
        fit: "contain",
        background: {
          r: 0,
          g: 0,
          b: 0,
          alpha: 0,
        },
      })
      .ensureAlpha()
      .png()
      .toBuffer();

    frames.push(frame);
  }

  console.log(
    `${frames.length} frames chargées avec succès.`
  );

  return frames;
}


// --------------------------------------------------
// 2. Définir le scénario du chat
// --------------------------------------------------

function getCatPosition(time) {
  // Le chat arrive et traverse la scène.
  if (time >= 18 && time < 21.5) {
    const progress = (time - 18) / 3.5;

    return {
      visible: true,
      type: "walking",
      x: -160 + progress * 1280,
      y: 550,
      frame: Math.floor((time - 18) * FPS) % 8,
      flip: false,
    };
  }

  // Le chat s'arrête pour observer le télescope.
  if (time >= 21.5 && time < 23) {
    return {
      visible: true,
      type: "walking",
      x: 1120,
      y: 550,
      frame: 4,
      flip: false,
    };
  }

  // Il revient vers la base en marchant.
  if (time >= 23 && time < 25.5) {
    const progress = (time - 23) / 2.5;

    return {
      visible: true,
      type: "walking",
      x: 1120 - progress * 620,
      y: 550,
      frame: Math.floor((time - 23) * FPS) % 8,
      flip: true,
    };
  }

  // Il s'installe sur la base et dort.
  if (time >= 25.5) {
    return {
      visible: true,
      type: "sleeping",
      x: 375,
      y: 520,
      frame: Math.floor((time - 25.5) / 0.55) % 4,
      flip: false,
    };
  }

  return { visible: false };
}

// --------------------------------------------------
// 3. Composer une image du télescope et du chat
// --------------------------------------------------

async function composeFrame(
  page,
  time,
  walkingFrames,
  sleepingFrames
) {
  // Contrôler précisément l'animation CSS du SVG.
  await page.evaluate((milliseconds) => {
    const animations = document.getAnimations({
      subtree: true,
    });

    for (const animation of animations) {
      animation.pause();
      animation.currentTime = milliseconds;
    }

    document.documentElement.getBoundingClientRect();
  }, time * 1000);

  const telescopeBuffer = await page.screenshot({
    type: "png",
    omitBackground: true,
  });

  const cat = getCatPosition(time);

  if (!cat.visible) {
    return telescopeBuffer;
  }

  const frames =
    cat.type === "walking"
      ? walkingFrames
      : sleepingFrames;

  let catBuffer = frames[cat.frame % frames.length];

  if (cat.flip) {
    catBuffer = await sharp(catBuffer)
      .flop()
      .png()
      .toBuffer();
  }

  return sharp(telescopeBuffer)
    .composite([
      {
        input: catBuffer,
        left: Math.round(cat.x),
        top: Math.round(cat.y),
        blend: "over",
      },
    ])
    .png()
    .toBuffer();
}

// --------------------------------------------------
// 4. Préparer une palette GIF commune
// --------------------------------------------------

async function preparePalette(page, walkingFrames, sleepingFrames) {
  const sampleTimes = [
    0, 3, 6, 9, 12, 15,
    18, 19.5, 21, 22, 24,
    25.5, 27, 28.5,
  ];

  const samples = [];

  for (const time of sampleTimes) {
    const buffer = await composeFrame(
      page,
      time,
      walkingFrames,
      sleepingFrames
    );

    const { data } = await sharp(buffer)
      .raw()
      .toBuffer({ resolveWithObject: true });

    // Échantillonnage pour limiter la mémoire utilisée.
    for (let i = 0; i < data.length; i += 64) {
      samples.push(
        data[i],
        data[i + 1],
        data[i + 2],
        data[i + 3]
      );
    }
  }

  return quantize(
    new Uint8Array(samples),
    256,
    {
      format: "rgba4444",
      oneBitAlpha: true,
    }
  );
}

// --------------------------------------------------
// 5. Générer le GIF final
// --------------------------------------------------

async function main() {
  console.log("Préparation des GIF du chat...");

  const walkingFrames = await loadGifFrames(
    WALKING_GIF,
    WALKING_WIDTH,
    WALKING_HEIGHT
  );

  const sleepingFrames = await loadGifFrames(
    SLEEPING_GIF,
    SLEEPING_WIDTH,
    SLEEPING_HEIGHT
  );

  console.log("Lecture du télescope SVG...");

  const svgSource = fs.readFileSync(INPUT_SVG, "utf8")
    .replace(/<\?xml[^>]*\?>/i, "");

  const browser = await chromium.launch({
    headless: true,
  });

  try {
    const page = await browser.newPage({
      viewport: {
        width: WIDTH,
        height: HEIGHT,
      },
      deviceScaleFactor: 1,
    });

    await page.setContent(`
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            html, body {
              margin: 0;
              padding: 0;
              width: ${WIDTH}px;
              height: ${HEIGHT}px;
              overflow: hidden;
              background: transparent;
            }

            svg {
              display: block;
              width: ${WIDTH}px !important;
              height: ${HEIGHT}px !important;
            }
          </style>
        </head>
        <body>
          ${svgSource}
        </body>
      </html>
    `);

    await page.evaluate(() =>
      document.fonts.ready
    );

    console.log("Préparation de la palette GIF...");

    const palette = await preparePalette(
      page,
      walkingFrames,
      sleepingFrames
    );

    const transparentIndex = palette.findIndex(
      color => color[3] === 0
    );

    if (transparentIndex === -1) {
      throw new Error(
        "La palette ne contient pas de couleur transparente."
      );
    }

    const gif = GIFEncoder();


    console.log(
      `Génération de ${TOTAL_FRAMES} frames...`
    );

    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const time = i / FPS;

      const composed = await composeFrame(
        page,
        time,
        walkingFrames,
        sleepingFrames
      );

      const { data } = await sharp(composed)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      // Transparence GIF binaire.
      for (let p = 3; p < data.length; p += 4) {
        data[p] = data[p] < 128 ? 0 : 255;
      }

      const indexed = applyPalette(
        new Uint8Array(data),
        palette,
        "rgba4444"
      );

      const options = {
        delay: 1000 / FPS,
        transparent: true,
        transparentIndex,
        dispose: 2,
      };

      if (i === 0) {
        options.palette = palette;
        options.repeat = 0;
      }

      gif.writeFrame(
        indexed,
        WIDTH,
        HEIGHT,
        options
      );

      if ((i + 1) % 20 === 0) {
        console.log(
          `Progression : ${i + 1}/${TOTAL_FRAMES}`
        );
      }
    }

    gif.finish();

    fs.writeFileSync(OUTPUT, gif.bytes());

    console.log("\nAnimation terminée !");
    console.log(`Fichier : ${OUTPUT}`);
    console.log(
      `Durée : ${TOTAL_DURATION} secondes`
    );
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error("Erreur :", error);
  process.exitCode = 1;
});
