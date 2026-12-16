
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { fileURLToPath } from "node:url";

// --------------------------------------------------
// 0. Configuration des chemins
// --------------------------------------------------

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const galaxyDirectory = path.join(root, "assets", "galaxies");
const outputSvg = path.join(root, "dist", "telescope-galaxies.svg");
const outputPng = path.join(root, "dist", "telescope-galaxies.png");

const WIDTH = 1800;
const HEIGHT = 1450;

// --------------------------------------------------
// 1. Chargement des sept photographies astronomiques
// --------------------------------------------------

// Les photographies originales ne sont jamais modifiées.
// Sharp crée uniquement des copies optimisées en mémoire.

const galaxyFiles = [
  "cluster7sisters.jpg",
  "blue.jpg",
  "blueSpiral.png",
  "galaxyy.png",
  "hubble-arp300-1-flat-cont-final.jpg",
  "milkyWy.png",
  "nebula.jpg",
];

const galaxies = await Promise.all(
  galaxyFiles.map(async (filename) => {
    const filePath = path.join(galaxyDirectory, filename);

    if (!fs.existsSync(filePath)) {
      throw new Error(`Photographie introuvable : ${filePath}`);
    }

    const buffer = await sharp(filePath)
      .rotate()
      .resize(850, 850, {
        fit: "cover",
        position: "centre",
        withoutEnlargement: true,
      })
      .jpeg({
        quality: 88,
        mozjpeg: true,
      })
      .toBuffer();

    return `data:image/jpeg;base64,${buffer.toString("base64")}`;
  })
);

// --------------------------------------------------
// 2. Helpers SVG
// --------------------------------------------------

function line(x1, y1, x2, y2, width = 8, color = "#788997") {
  return `
    <path
      d="M ${x1} ${y1} L ${x2} ${y2}"
      stroke="${color}"
      stroke-width="${width}"
      stroke-linecap="round"
      fill="none"
    />
  `;
}

function beam(x1, y1, x2, y2, width = 13) {
  return `
    <g>
      ${line(
        x1 + 3,
        y1 + 5,
        x2 + 3,
        y2 + 5,
        width + 3,
        "#111c27"
      )}

      ${line(
        x1,
        y1,
        x2,
        y2,
        width,
        "url(#metal)"
      )}

      ${line(
        x1,
        y1,
        x2,
        y2,
        2,
        "#d4e0e8"
      )}
    </g>
  `;
}

function bolt(x, y, radius = 5) {
  return `
    <circle
      cx="${x}"
      cy="${y}"
      r="${radius + 2}"
      fill="#111820"
    />

    <circle
      cx="${x}"
      cy="${y}"
      r="${radius}"
      fill="url(#boltMetal)"
    />

    <path
      d="M ${x - radius * 0.5} ${y} H ${x + radius * 0.5}"
      stroke="#394b59"
      stroke-width="1.5"
    />
  `;
}

// --------------------------------------------------
// 3. Configuration des sept miroirs
// --------------------------------------------------

const orbitRadius = 170;

// Miroir central.
const mirrorPositions = [
  { x: 0, y: 0 },
];

// Ajouter les six miroirs périphériques AVANT
// de construire les renforts mécaniques.

for (let i = 0; i < 6; i++) {
  const angle = (i * Math.PI) / 3;

  mirrorPositions.push({
    x: Math.cos(angle) * orbitRadius,
    y: Math.sin(angle) * orbitRadius,
  });
}

// Vérification : nous devons avoir exactement sept miroirs.
if (mirrorPositions.length !== 7) {
  throw new Error(
    `Nombre de miroirs incorrect : ${mirrorPositions.length}`
  );
}

// --------------------------------------------------
// 4. Armature de liaison des sept miroirs
// --------------------------------------------------

let mirrorSupports = "";

// Relier le miroir central aux six miroirs périphériques.
for (let i = 1; i < mirrorPositions.length; i++) {
  const mirror = mirrorPositions[i];

  mirrorSupports += beam(
    0,
    0,
    mirror.x,
    mirror.y,
    15
  );
}

// Relier les six miroirs périphériques entre eux.
for (let i = 1; i <= 6; i++) {
  const current = mirrorPositions[i];
  const next = mirrorPositions[i === 6 ? 1 : i + 1];

  mirrorSupports += beam(
    current.x,
    current.y,
    next.x,
    next.y,
    11
  );
}

// --------------------------------------------------
// 5. Construction des sept miroirs
// --------------------------------------------------

function createMirror(index, position, image) {
  const { x, y } = position;

  return `
    <g transform="translate(${x} ${y})">

      <defs>
        <clipPath id="mirrorClip${index}">
          <ellipse
            cx="0"
            cy="0"
            rx="106"
            ry="84"
          />
        </clipPath>

        <radialGradient id="glass${index}">
          <stop
            offset="0%"
            stop-color="#ffffff"
            stop-opacity=".08"
          />

          <stop
            offset="80%"
            stop-color="#8db4c9"
            stop-opacity=".05"
          />

          <stop
            offset="100%"
            stop-color="#172d3b"
            stop-opacity=".45"
          />
        </radialGradient>
        <linearGradient id="silverRod" x1="0%" y1="0%" x2="100%" y2="0%">
  <stop offset="0%" stop-color="#697780"/>
  <stop offset="20%" stop-color="#dce2e6"/>
  <stop offset="45%" stop-color="#ffffff"/>
  <stop offset="65%" stop-color="#aab4bc"/>
  <stop offset="85%" stop-color="#eef1f3"/>
  <stop offset="100%" stop-color="#697780"/>
</linearGradient>
      </defs>

      <!-- Corps extérieur de la cellule -->
      <ellipse
        cx="0"
        cy="9"
        rx="119"
        ry="96"
        fill="#111b25"
        stroke="#394a59"
        stroke-width="12"
      />

      <!-- Bague métallique -->
      <ellipse
        cx="0"
        cy="0"
        rx="113"
        ry="90"
        fill="none"
        stroke="url(#metal)"
        stroke-width="13"
      />

      <ellipse
        cx="0"
        cy="0"
        rx="108"
        ry="86"
        fill="none"
        stroke="#d2dce3"
        stroke-opacity=".55"
        stroke-width="2"
      />

      <!-- Photographie astronomique -->
      <image
        href="${image}"
        x="-106"
        y="-84"
        width="212"
        height="168"
        preserveAspectRatio="xMidYMid slice"
        clip-path="url(#mirrorClip${index})"
      />

      <!-- Reflet optique, sans retoucher la photographie -->
      <ellipse
        cx="0"
        cy="0"
        rx="106"
        ry="84"
        fill="url(#glass${index})"
        pointer-events="none"
      />

      <!-- Anneau intérieur -->
      <ellipse
        cx="0"
        cy="0"
        rx="106"
        ry="84"
        fill="none"
        stroke="#c9d6df"
        stroke-opacity=".8"
        stroke-width="2"
      />

      <!-- Fixations -->
      ${Array.from({ length: 8 }, (_, i) => {
        const angle = (i * Math.PI) / 4;
        const bx = Math.cos(angle) * 114;
        const by = Math.sin(angle) * 91;

        return bolt(bx, by, 4);
      }).join("")}

    </g>
  `;
}

// --------------------------------------------------
// 6. Structure mécanique arrière
// --------------------------------------------------

let rearStructure = "";

// Deux grandes armatures latérales.
rearStructure += `
  <path
    d="
      M 390 330 L 300 810 L 510 1000
      M 1410 330 L 1500 810 L 1290 1000
    "
    fill="none"
    stroke="#17232e"
    stroke-width="35"
  />
`;

// Supports inclinés.
rearStructure += beam(390, 330, 650, 940, 22);
rearStructure += beam(1410, 330, 1150, 940, 22);
rearStructure += beam(390, 330, 1410, 330, 22);

// Renforts croisés.
rearStructure += beam(390, 330, 1150, 940, 13);
rearStructure += beam(1410, 330, 650, 940, 13);

// Piliers et connexions.
rearStructure += beam(520, 530, 1280, 530, 15);
rearStructure += beam(480, 730, 1320, 730, 15);

// Socle inférieur.
rearStructure += `
  <ellipse
    cx="900"
    cy="1080"
    rx="440"
    ry="95"
    fill="#101923"
    stroke="url(#metal)"
    stroke-width="18"
  />

  <ellipse
    cx="900"
    cy="1065"
    rx="385"
    ry="70"
    fill="#263541"
    stroke="#8194a2"
    stroke-width="7"
  />
`;

rearStructure += beam(650, 930, 720, 1060, 32);
rearStructure += beam(1150, 930, 1080, 1060, 32);
rearStructure += beam(900, 950, 900, 1060, 38);

// --------------------------------------------------
// 7. Structure circulaire des miroirs
// --------------------------------------------------

let mirrorFrame = "";

mirrorFrame += `
  <ellipse
    cx="0"
    cy="0"
    rx="310"
    ry="270"
    fill="#121c26"
    stroke="url(#metal)"
    stroke-width="26"
  />

  <ellipse
    cx="0"
    cy="0"
    rx="287"
    ry="247"
    fill="none"
    stroke="#d1dce3"
    stroke-opacity=".55"
    stroke-width="5"
  />
`;

// --------------------------------------------------
// 8. Assemblage des photographies et miroirs
// --------------------------------------------------

const mirrorMarkup = mirrorPositions
  .map((position, index) => {
    return createMirror(
      index + 1,
      position,
      galaxies[index]
    );
  })
  .join("");

// --------------------------------------------------
// 9. Fixations principales
// --------------------------------------------------

let bolts = "";

for (const position of [
  [390, 330],
  [1410, 330],
  [480, 730],
  [1320, 730],
  [650, 940],
  [1150, 940],
  [900, 1060],
]) {
  bolts += bolt(position[0], position[1], 7);
}

// --------------------------------------------------
// 10. Assemblage final du SVG
// --------------------------------------------------

const svg = `
<svg
  xmlns="http://www.w3.org/2000/svg"
  xmlns:xlink="http://www.w3.org/1999/xlink"
  width="${WIDTH}"
  height="${HEIGHT}"
  viewBox="180 180 1440 1160"
>

  <defs>

    <!-- Matériau métallique -->
    <linearGradient id="metal" x2="1" y2="1">
      <stop offset="0%" stop-color="#f0f4f6"/>
      <stop offset="20%" stop-color="#899ba9"/>
      <stop offset="45%" stop-color="#dce4e9"/>
      <stop offset="70%" stop-color="#627583"/>
      <stop offset="100%" stop-color="#d7e0e6"/>
    </linearGradient>

    <!-- Matériau des boulons -->
    <linearGradient id="boltMetal" x2="1" y2="1">
      <stop offset="0%" stop-color="#e8eef2"/>
      <stop offset="50%" stop-color="#778a98"/>
      <stop offset="100%" stop-color="#273844"/>
    </linearGradient>

    <!-- Ombre douce -->
    <filter
      id="shadow"
      x="-30%"
      y="-30%"
      width="160%"
      height="160%"
    >
      <feGaussianBlur stdDeviation="20"/>
    </filter>

  </defs>

  <!-- Ombre sous le télescope -->
  <ellipse
    cx="900"
    cy="1060"
    rx="500"
    ry="100"
    fill="#000000"
    opacity=".30"
    filter="url(#shadow)"
  />

  <!-- Structure mécanique arrière -->
  <g opacity=".98">
    ${rearStructure}
  </g>

  <!-- Structure circulaire et renforts -->
  <g transform="translate(900 485)">
    ${mirrorFrame}
    ${mirrorSupports}
  </g>

  <!-- Sept miroirs et leurs photographies -->
  <g transform="translate(900 485)">
    ${mirrorMarkup}
  </g>

  <!-- Fixations principales -->
  ${bolts}

  <!-- Titre -->
  <text
    x="900"
    y="125"
    text-anchor="middle"
    fill="#e7edf2"
    font-family="Arial, sans-serif"
    font-size="36"
    letter-spacing="7"
  >
    GIANT MAGELLAN TELESCOPE
  </text>

  <text
    x="900"
    y="166"
    text-anchor="middle"
    fill="#8fa8b9"
    font-family="Arial, sans-serif"
    font-size="17"
    letter-spacing="4"
  >
    SEVEN MIRRORS · SEVEN GALAXIES
  </text>

</svg>
`;

// --------------------------------------------------
// 11. Génération des fichiers
// --------------------------------------------------

fs.mkdirSync(path.dirname(outputSvg), {
  recursive: true,
});

// Fichier SVG.
fs.writeFileSync(outputSvg, svg, "utf8");

// Image PNG avec transparence.
await sharp(Buffer.from(svg))
  .png()
  .toFile(outputPng);

console.log("GMT SVG illustration generated.");
console.log(`Number of mirrors: ${mirrorPositions.length}`);
console.log(`SVG: ${outputSvg}`);
console.log(`PNG: ${outputPng}`);
