
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const galaxyDirectory = path.join(root, "assets", "galaxies");
const outputSvg = path.join(root, "dist", "telescope-galaxies.svg");
const outputPng = path.join(root, "dist", "telescope-galaxies.png");

const WIDTH = 1800;
const HEIGHT = 1450;

// Les photographies originales ne sont jamais modifiées.
// Nous créons seulement des copies optimisées en mémoire
// pour les intégrer dans notre illustration.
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
// 1. Configuration des sept miroirs
// --------------------------------------------------

const orbitRadius = 170;
const mirrorPositions = [
  { x: 0, y: 0 },
];

// --------------------------------------------------
// Armature de liaison des sept miroirs
// --------------------------------------------------

let mirrorSupports = "";

// Six renforts reliant le miroir central
// aux six miroirs périphériques.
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

// Anneau de renfort reliant les six miroirs périphériques.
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

for (let i = 0; i < 6; i++) {
  const angle = (i * Math.PI) / 3;

  mirrorPositions.push({
    x: Math.cos(angle) * orbitRadius,
    y: Math.sin(angle) * orbitRadius,
  });
}

// --------------------------------------------------
// 2. Helpers SVG
// --------------------------------------------------

const escapeXml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

function line(x1, y1, x2, y2, width = 8, color = "#788997") {
  return `
    <path
      d="M ${x1} ${y1} L ${x2} ${y2}"
      stroke="${color}"
      stroke-width="${width}"
      stroke-linecap="round"
      fill="none"
    />`;
}

function beam(x1, y1, x2, y2, width = 13) {
  return `
    <g>
      ${line(x1 + 3, y1 + 5, x2 + 3, y2 + 5, width + 3, "#111c27")}
      ${line(x1, y1, x2, y2, width, "url(#metal)")}
      ${line(x1, y1, x2, y2, 2, "#d4e0e8")}
    </g>`;
}

function bolt(x, y, radius = 5) {
  return `
    <circle cx="${x}" cy="${y}" r="${radius + 2}" fill="#111820"/>
    <circle cx="${x}" cy="${y}" r="${radius}" fill="url(#boltMetal)"/>
    <path
      d="M ${x - radius * 0.5} ${y} H ${x + radius * 0.5}"
      stroke="#394b59"
      stroke-width="1.5"
    />`;
}

// --------------------------------------------------
// 3. Construction des sept miroirs
// --------------------------------------------------

function createMirror(index, position, image) {
  const { x, y } = position;

  return `
    <g transform="translate(${x} ${y})">

      <defs>
        <clipPath id="mirrorClip${index}">
          <ellipse cx="0" cy="0" rx="106" ry="84"/>
        </clipPath>

        <radialGradient id="glass${index}">
          <stop offset="0%" stop-color="#ffffff" stop-opacity=".08"/>
          <stop offset="80%" stop-color="#8db4c9" stop-opacity=".05"/>
          <stop offset="100%" stop-color="#172d3b" stop-opacity=".45"/>
        </radialGradient>
      </defs>

      <!-- Corps extérieur de la cellule -->
      <ellipse
        cx="0" cy="9"
        rx="119" ry="96"
        fill="#111b25"
        stroke="#394a59"
        stroke-width="12"
      />

      <!-- Bague métallique -->
      <ellipse
        cx="0" cy="0"
        rx="113" ry="90"
        fill="none"
        stroke="url(#metal)"
        stroke-width="13"
      />

      <ellipse
        cx="0" cy="0"
        rx="108" ry="86"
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
        cx="0" cy="0"
        rx="106" ry="84"
        fill="url(#glass${index})"
        pointer-events="none"
      />

      <!-- Anneau intérieur -->
      <ellipse
        cx="0" cy="0"
        rx="106" ry="84"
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
// 4. Structure mécanique arrière
// --------------------------------------------------

let rearStructure = "";

// Deux grandes armatures latérales
rearStructure += `
  <path
    d="M 390 330 L 300 810 L 510 1000
       M 1410 330 L 1500 810 L 1290 1000"
    fill="none"
    stroke="#17232e"
    stroke-width="35"
  />
`;

// Supports inclinés
rearStructure += beam(390, 330, 650, 940, 22);
rearStructure += beam(1410, 330, 1150, 940, 22);
rearStructure += beam(390, 330, 1410, 330, 22);

// Renforts croisés
rearStructure += beam(390, 330, 1150, 940, 13);
rearStructure += beam(1410, 330, 650, 940, 13);

// Piliers et connexions
rearStructure += beam(520, 530, 1280, 530, 15);
rearStructure += beam(480, 730, 1320, 730, 15);

// Socle inférieur
rearStructure += `
  <ellipse
    cx="900" cy="1080"
    rx="440" ry="95"
    fill="#101923"
    stroke="url(#metal)"
    stroke-width="18"
  />

  <ellipse
    cx="900" cy="1065"
    rx="385" ry="70"
    fill="#263541"
    stroke="#8194a2"
    stroke-width="7"
  />
`;

rearStructure += beam(650, 930, 720, 1060, 32);
rearStructure += beam(1150, 930, 1080, 1060, 32);
rearStructure += beam(900, 950, 900, 1060, 38);

// --------------------------------------------------
// 5. Structure circulaire des miroirs
// --------------------------------------------------

let mirrorFrame = "";

mirrorFrame += `
  <ellipse
    cx="0" cy="0"
    rx="310" ry="270"
    fill="#121c26"
    stroke="url(#metal)"
    stroke-width="26"
  />

  <ellipse
    cx="0" cy="0"
    rx="287" ry="247"
    fill="none"
    stroke="#d1dce3"
    stroke-opacity=".55"
    stroke-width="5"
  />
`;

// Assemblage des miroirs
const mirrorMarkup = mirrorPositions
  .map((position, index) =>
    createMirror(index + 1, position, galaxies[index])
  )
  .join("");

// --------------------------------------------------
// 6. Assemblage final
// --------------------------------------------------

let bolts = "";

for (const position of [
  [390, 330], [1410, 330],
  [480, 730], [1320, 730],
  [650, 940], [1150, 940],
  [900, 1060],
]) {
  bolts += bolt(position[0], position[1], 7);
}

const svg = `
<svg xmlns="http://www.w3.org/2000/svg"
     xmlns:xlink="http://www.w3.org/1999/xlink"
     width="${WIDTH}"
     height="${HEIGHT}"
     viewBox="180 180 1440 1160">

  <defs>
    <linearGradient id="background" x2="0" y2="1">
      <stop offset="0%" stop-color="#071522"/>
      <stop offset="100%" stop-color="#102b40"/>
    </linearGradient>

    <linearGradient id="metal" x2="1" y2="1">
      <stop offset="0%" stop-color="#f0f4f6"/>
      <stop offset="20%" stop-color="#899ba9"/>
      <stop offset="45%" stop-color="#dce4e9"/>
      <stop offset="70%" stop-color="#627583"/>
      <stop offset="100%" stop-color="#d7e0e6"/>
    </linearGradient>

    <linearGradient id="boltMetal" x2="1" y2="1">
      <stop offset="0%" stop-color="#e8eef2"/>
      <stop offset="50%" stop-color="#778a98"/>
      <stop offset="100%" stop-color="#273844"/>
    </linearGradient>

    <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="20"/>
    </filter>

    <radialGradient id="halo">
      <stop offset="0%" stop-color="#426783" stop-opacity=".22"/>
      <stop offset="100%" stop-color="#071522" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <!-- Fond spatial -->
  <rect width="100%" height="100%" fill="url(#background)"/>

  <ellipse
    cx="900" cy="570"
    rx="720" ry="570"
    fill="url(#halo)"
  />

  <ellipse
    cx="900" cy="1060"
    rx="500" ry="100"
    fill="#000000"
    opacity=".55"
    filter="url(#shadow)"
  />

  <!-- Structure arrière -->
  <g opacity=".98">
    ${rearStructure}
  </g>

  <!-- Structure circulaire -->
  <g transform="translate(900 485)">
    ${mirrorFrame}
  </g>

  <!-- Sept photographies dans les miroirs -->
  <g transform="translate(900 485)">
    ${mirrorMarkup}
  </g>

  <!-- Fixations principales -->
  ${bolts}

  <!-- Titre -->
  <text
    x="900" y="125"
    text-anchor="middle"
    fill="#e7edf2"
    font-family="Arial, sans-serif"
    font-size="36"
    letter-spacing="7"
  >GIANT MAGELLAN TELESCOPE</text>

  <text
    x="900" y="166"
    text-anchor="middle"
    fill="#8fa8b9"
    font-family="Arial, sans-serif"
    font-size="17"
    letter-spacing="4"
  >SEVEN MIRRORS · SEVEN GALAXIES</text>

</svg>
`;

fs.mkdirSync(path.dirname(outputSvg), { recursive: true });

fs.writeFileSync(outputSvg, svg, "utf8");

await sharp(Buffer.from(svg))
  .png()
  .toFile(outputPng);

console.log("GMT SVG illustration generated.");
console.log(`SVG: ${outputSvg}`);
console.log(`PNG: ${outputPng}`);
