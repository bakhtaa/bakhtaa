
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { fileURLToPath } from "node:url";

// --------------------------------------------------
// 0. Configuration
// --------------------------------------------------

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const galaxyDirectory = path.join(root, "assets", "galaxies");
const outputSvg = path.join(
  root,
  "dist",
  "telescope-galaxies-animated.svg"
);

const WIDTH = 1800;
const HEIGHT = 1450;

// Durée totale de la séquence.
const TOTAL_DURATION = 18;

// --------------------------------------------------
// 1. Configuration de la photographie astronomique
// --------------------------------------------------

const galaxyFile = path.join(galaxyDirectory, "galaxy.jpg");

if (!fs.existsSync(galaxyFile)) {
  throw new Error(`Photographie introuvable : ${galaxyFile}`);
}

// Dimensions des régions extraites de la photographie.
const CROP_WIDTH = 500;
const CROP_HEIGHT = 396;

// Distance entre le centre de l'image et les régions périphériques.
const CROP_ORBIT_RADIUS = 500;

// --------------------------------------------------
// 2. Fonctions de construction SVG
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

      ${line(x1, y1, x2, y2, width, "url(#metal)")}

      ${line(x1, y1, x2, y2, 2, "#d4e0e8")}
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

// Chaque composant reçoit sa propre animation.
// Le délai détermine le moment de son apparition.
function animatedPart(content, delay, extraClass = "") {
  return `
    <g
      class="assemble ${extraClass}"
      style="--delay: ${delay}s"
    >
      ${content}
    </g>
  `;
}

// --------------------------------------------------
// 3. Configuration des sept miroirs
// --------------------------------------------------

const orbitRadius = 185;

const mirrorPositions = [
  { x: 0, y: 0 },
];

// Ajouter les six miroirs périphériques.
for (let i = 0; i < 6; i++) {
  const angle = (i * Math.PI) / 3;

  mirrorPositions.push({
    x: Math.cos(angle) * orbitRadius,
    y: Math.sin(angle) * orbitRadius,
  });
}

if (mirrorPositions.length !== 7) {
  throw new Error("Le télescope doit comporter sept miroirs.");
}
// --------------------------------------------------
// 3.1 Découpage de galaxy.jpg en sept régions
// --------------------------------------------------

const galaxyMetadata = await sharp(galaxyFile)
  .rotate()
  .metadata();

const imageCenterX = Math.floor(galaxyMetadata.width / 2);
const imageCenterY = Math.floor(galaxyMetadata.height / 2);

// Vérification des dimensions disponibles.
if (
  galaxyMetadata.width < CROP_WIDTH ||
  galaxyMetadata.height < CROP_HEIGHT
) {
  throw new Error("L'image galaxy.jpg est trop petite.");
}

// Chaque miroir reçoit une région différente de la même image.
const galaxies = await Promise.all(
  mirrorPositions.map(async (position, index) => {
    const cropCenterX = Math.round(
      imageCenterX +
      (position.x / orbitRadius) * CROP_ORBIT_RADIUS
    );

    const cropCenterY = Math.round(
      imageCenterY +
      (position.y / orbitRadius) * CROP_ORBIT_RADIUS
    );

    const left = cropCenterX - Math.floor(CROP_WIDTH / 2);
    const top = cropCenterY - Math.floor(CROP_HEIGHT / 2);

    // Vérifier que le découpage reste dans les limites de l'image.
    if (
      left < 0 ||
      top < 0 ||
      left + CROP_WIDTH > galaxyMetadata.width ||
      top + CROP_HEIGHT > galaxyMetadata.height
    ) {
      throw new Error(
        `Découpage hors limites pour le miroir ${index + 1}`
      );
    }

    const buffer = await sharp(galaxyFile)
      .rotate()
      .extract({
        left,
        top,
        width: CROP_WIDTH,
        height: CROP_HEIGHT,
      })
      .jpeg({
        quality: 90,
        mozjpeg: true,
      })
      .toBuffer();

    console.log(
      `Région ${index + 1}/7 extraite : x=${left}, y=${top}`
    );

    return `data:image/jpeg;base64,${buffer.toString("base64")}`;
  })
);

console.log("Les sept régions de galaxy.jpg sont prêtes.");

// --------------------------------------------------
// 4. Armature des sept miroirs
// --------------------------------------------------

let mirrorSupports = "";

// Six renforts partant du miroir central.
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

// Anneau reliant les six miroirs périphériques.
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
 // 5. Construction des composants individuels des miroirs
 // --------------------------------------------------

// A. Cellule métallique vide.

function createMirrorHousing(index) {
  return `
    <!-- Corps extérieur renforcé -->
    <ellipse
      cx="0"
      cy="10"
      rx="145"
      ry="116"
      fill="#101923"
      stroke="#394a59"
      stroke-width="13"
    />

    <!-- Surface intérieure de la cellule -->
    <ellipse
      cx="0"
      cy="0"
      rx="132"
      ry="105"
      fill="#aeb8c0"
    />

    <!-- Reflets métalliques -->
    <ellipse
      cx="0"
      cy="0"
      rx="132"
      ry="105"
      fill="url(#silverSurface)"
      opacity=".75"
    />

    <!-- Bague métallique extérieure -->
    <ellipse
      cx="0"
      cy="0"
      rx="140"
      ry="111"
      fill="none"
      stroke="url(#metal)"
      stroke-width="14"
    />

    <!-- Bordure intérieure -->
    <ellipse
      cx="0"
      cy="0"
      rx="132"
      ry="105"
      fill="none"
      stroke="#ffffff"
      stroke-opacity=".8"
      stroke-width="2"
    />
  `;
}

// B. Surface optique contenant la photographie.
function createMirrorPhoto(index, image) {
  return `
    <defs>
      <clipPath id="mirrorClip${index}">
  <ellipse
    cx="0"
    cy="0"
    rx="132"
    ry="105"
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
    </defs>

    <!-- Photographie astronomique -->
    <image
  href="${image}"
  x="-132"
  y="-105"
  width="264"
  height="210"
  preserveAspectRatio="xMidYMid slice"
  clip-path="url(#mirrorClip${index})"
/>

    <!-- Reflet optique -->
    <ellipse
      cx="0"
      cy="0"
    rx="132"
ry="105"
      fill="url(#glass${index})"
      pointer-events="none"
    />
  `;
}

// C. Finition métallique et fixations.
function createMirrorDetails() {
  return `
    <!-- Anneau intérieur -->
    <ellipse
  cx="0"
  cy="0"
  rx="132"
  ry="105"
  fill="none"
  stroke="#c9d6df"
  stroke-opacity=".8"
  stroke-width="2"
/>

    <!-- Fixations -->
    ${Array.from({ length: 8 }, (_, i) => {
      const angle = (i * Math.PI) / 4;
      const bx = Math.cos(angle) * 140;
const by = Math.sin(angle) * 111;

      return bolt(bx, by, 4);
    }).join("")}
  `;
}


// --------------------------------------------------
// 6. Armature arrière : apparition composant par composant
// --------------------------------------------------

let rearParts = "";

// 6.1 Armatures latérales.

rearParts += animatedPart(
  `
    ${metallicSupport(
      "M 390 330 L 300 810 L 510 1000",
      35
    )}

    ${metallicSupport(
      "M 1410 330 L 1500 810 L 1290 1000",
      35
    )}
  `,
  0.3
);


// 6.2 Supports inclinés.
rearParts += animatedPart(
  beam(390, 330, 650, 940, 22),
  1.2
);

function metallicSupport(d, width = 35) {
  return `
    <g>
      <!-- Ombre pour donner du relief -->
      <path
        d="${d}"
        fill="none"
        stroke="#101820"
        stroke-width="${width + 7}"
        stroke-linecap="round"
        stroke-linejoin="round"
        transform="translate(3 5)"
      />

      <!-- Corps métallique -->
      <path
        d="${d}"
        fill="none"
        stroke="url(#metal)"
        stroke-width="${width}"
        stroke-linecap="round"
        stroke-linejoin="round"
      />

      <!-- Reflet lumineux -->
      <path
        d="${d}"
        fill="none"
        stroke="#ffffff"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        opacity=".65"
      />
    </g>
  `;
}

rearParts += animatedPart(
  beam(1410, 330, 1150, 940, 22),
  1.8
);

// 6.3 Poutre supérieure.
rearParts += animatedPart(
  beam(390, 330, 1410, 330, 22),
  2.4
);

// 6.4 Renforts diagonaux.
rearParts += animatedPart(
  beam(390, 330, 1150, 940, 13),
  2.8
);

rearParts += animatedPart(
  beam(1410, 330, 650, 940, 13),
  3.2
);

// 6.5 Connexions horizontales.
rearParts += animatedPart(
  beam(520, 530, 1280, 530, 15),
  3.6
);

rearParts += animatedPart(
  beam(480, 730, 1320, 730, 15),
  3.9
);

// --------------------------------------------------
// 7. Construction du socle inférieur
// --------------------------------------------------




const baseMarkup = `
  <!-- Plateau extérieur : même forme et mêmes dimensions -->
  <ellipse
    cx="900"
    cy="1080"
    rx="440"
    ry="95"
    fill="url(#silverSurface)"
    stroke="url(#metal)"
    stroke-width="18"
  />

  <!-- Surface intérieure : même cercle original -->
  <ellipse
    cx="900"
    cy="1065"
    rx="385"
    ry="70"
    fill="url(#silverSurface)"
  />

  <!-- Reflet argenté contenu dans le plateau -->
  <ellipse
    cx="900"
    cy="1065"
    rx="385"
    ry="70"
    fill="url(#silverReflection)"
    opacity=".65"
  />

  <!-- Glitter limité à la surface intérieure -->
  <ellipse
    cx="900"
    cy="1065"
    rx="385"
    ry="70"
    fill="url(#glitterPattern)"
    opacity=".75"
  />

  ${beam(650, 930, 720, 1060, 32)}
  ${beam(1150, 930, 1080, 1060, 32)}
  
`;



// --------------------------------------------------
// 8. Anneau principal
// --------------------------------------------------

// --------------------------------------------------
// 8. Plaque principale Silver Glitter
// --------------------------------------------------

const mirrorFrame = `
  <defs>
    <clipPath id="mainPlateClip">
      <ellipse
        cx="0"
        cy="0"
        rx="370"
        ry="320"
      />
    </clipPath>
  </defs>

  <!-- Corps extérieur de la plaque -->
  <ellipse
    cx="0"
    cy="0"
    rx="390"
    ry="340"
    fill="#111923"
    stroke="url(#metal)"
    stroke-width="25"
  />

  <!-- Surface intérieure argentée -->
  <g clip-path="url(#mainPlateClip)">

    <!-- Base métallique -->
    <rect
      x="-400"
      y="-350"
      width="800"
      height="700"
      fill="url(#silverSurface)"
      filter="url(#silverLeaf)"
    />

    <!-- Reflets lumineux -->
    <ellipse
      cx="-100"
      cy="-130"
      rx="340"
      ry="210"
      fill="url(#silverReflection)"
      opacity=".75"
    />

    <!-- Texture scintillante -->
    <rect
      x="-400"
      y="-350"
      width="800"
      height="700"
      fill="url(#glitterPattern)"
      opacity=".85"
    />

    <!-- Reflet métallique supplémentaire -->
    <path
      d="M -380 -160 Q 0 -350 380 -160"
      fill="none"
      stroke="#ffffff"
      stroke-width="5"
      opacity=".25"
    />
  </g>

  <!-- Anneau métallique intérieur -->
  <ellipse
    cx="0"
    cy="0"
    rx="370"
    ry="320"
    fill="none"
    stroke="#ffffff"
    stroke-opacity=".8"
    stroke-width="4"
  />

  <!-- Anneau extérieur -->
  <ellipse
    cx="0"
    cy="0"
    rx="390"
    ry="340"
    fill="none"
    stroke="url(#metal)"
    stroke-width="12"
  />

  <!-- Fixations périphériques -->
  ${Array.from({ length: 24 }, (_, i) => {
    const angle = (i * Math.PI * 2) / 24;

    return bolt(
      Math.cos(angle) * 380,
      Math.sin(angle) * 330,
      5
    );
  }).join("")}
`;


 // --------------------------------------------------
 // 9. Installation progressive des sept miroirs
 // --------------------------------------------------

let mirrorMarkup = "";

mirrorPositions.forEach((position, index) => {
  const mirrorIndex = index + 1;
  const image = galaxies[index];

  // Chaque miroir possède trois moments d'installation.
  const housingDelay = 7 + index * 1.05;
  const photoDelay = housingDelay + 0.55;
  const detailsDelay = housingDelay + 0.95;

  mirrorMarkup += `
    <g transform="translate(${position.x} ${position.y})">

      <!-- A. La cellule métallique arrive en premier -->
      ${animatedPart(
        createMirrorHousing(),
        housingDelay
      )}

      <!-- B. La photographie apparaît ensuite -->
      <g
        class="photo-reveal"
        style="--delay: ${photoDelay}s"
      >
        ${createMirrorPhoto(mirrorIndex, image)}
      </g>

      <!-- C. Les fixations terminent l'assemblage -->
      ${animatedPart(
        createMirrorDetails(),
        detailsDelay
      )}

    </g>
  `;
});


// --------------------------------------------------
// 10. Fixations principales
// --------------------------------------------------

let mainBolts = "";

for (const position of [
  [390, 330],
  [1410, 330],
  [480, 730],
  [1320, 730],
  [650, 940],
  [1150, 940],
  [900, 1060],
]) {
  mainBolts += bolt(position[0], position[1], 7);
}

// --------------------------------------------------
// 10.1 Chat noir qui se promène autour du télescope
// --------------------------------------------------
/*
const catMarkup = `
  <g class="cat-patrol">
    <g transform="scale(0.72)">

      <!-- Ombre sous le chat -->
      <ellipse
        cx="48"
        cy="43"
        rx="67"
        ry="7"
        fill="#000000"
        opacity=".35"
      />

      <!-- Queue animée -->
      <path
        class="cat-tail"
        d="M 12 -8 C -10 -22 -20 -52 -4 -66 C 7 -77 21 -67 14 -57"
        fill="none"
        stroke="#080b10"
        stroke-width="13"
        stroke-linecap="round"
      />

      <!-- Corps -->
      <g class="cat-body">
        <ellipse
          cx="44"
          cy="-5"
          rx="49"
          ry="23"
          fill="#080b10"
        />

        <!-- Fourrure et contour du dos -->
        <path
          d="M 5 -15 Q 28 -37 65 -23 Q 82 -18 91 -7"
          fill="none"
          stroke="#303943"
          stroke-width="2"
          opacity=".7"
        />

        <!-- Pattes arrière -->
        <g class="cat-leg cat-leg-1">
          <path
            d="M 15 5 L 10 28 Q 8 36 20 36"
            fill="none"
            stroke="#080b10"
            stroke-width="11"
            stroke-linecap="round"
          />
        </g>

        <g class="cat-leg cat-leg-2">
          <path
            d="M 34 8 L 38 29 Q 40 36 50 36"
            fill="none"
            stroke="#080b10"
            stroke-width="11"
            stroke-linecap="round"
          />
        </g>

        <!-- Pattes avant -->
        <g class="cat-leg cat-leg-3">
          <path
            d="M 72 3 L 69 29 Q 68 36 80 36"
            fill="none"
            stroke="#080b10"
            stroke-width="10"
            stroke-linecap="round"
          />
        </g>

        <g class="cat-leg cat-leg-4">
          <path
            d="M 86 0 L 94 27 Q 97 35 106 33"
            fill="none"
            stroke="#080b10"
            stroke-width="10"
            stroke-linecap="round"
          />
        </g>

        <!-- Tête -->
        <circle
          cx="91"
          cy="-25"
          r="21"
          fill="#080b10"
        />

        <!-- Oreilles -->
        <path
          d="M 75 -38 L 76 -61 L 91 -44 Z"
          fill="#080b10"
        />

        <path
          d="M 96 -44 L 111 -61 L 109 -34 Z"
          fill="#080b10"
        />

        <!-- Reflets des oreilles -->
        <path
          d="M 80 -43 L 79 -54 L 87 -45 Z"
          fill="#75515b"
          opacity=".7"
        />

        <path
          d="M 101 -44 L 107 -54 L 105 -40 Z"
          fill="#75515b"
          opacity=".7"
        />

        <!-- Yeux -->
        <ellipse
          cx="101"
          cy="-27"
          rx="3.2"
          ry="4.5"
          fill="#d8b66b"
        />

        <ellipse
          cx="102"
          cy="-27"
          rx="1"
          ry="3.2"
          fill="#101010"
        />

        <!-- Museau -->
        <circle
          cx="109"
          cy="-17"
          r="3"
          fill="#a97882"
        />

        <!-- Moustaches -->
        <g
          stroke="#aeb7bf"
          stroke-width="1"
          opacity=".75"
        >
          <path d="M 108 -15 L 124 -20"/>
          <path d="M 109 -12 L 126 -12"/>
          <path d="M 108 -9 L 122 -4"/>
        </g>
      </g>
    </g>
  </g>
`;
*/

// --------------------------------------------------
// 11. Animation CSS
// --------------------------------------------------

const animationStyles = `
  .assemble {
    opacity: 0;
    transform-box: fill-box;
    transform-origin: center;
    animation: assemble 0.8s cubic-bezier(.2,.8,.2,1)
      var(--delay) both;
  }

  @keyframes assemble {
    0% {
      opacity: 0;
      transform: translateY(-35px) scale(.96);
    }

    65% {
      opacity: 1;
      transform: translateY(3px) scale(1.01);
    }

    100% {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }

  .mirror {
    transform-box: fill-box;
    transform-origin: center;
  }

  .final-title {
    opacity: 0;
    animation: titleReveal 1.2s ease-out 15.4s both;
  }

  @keyframes titleReveal {
    from {
      opacity: 0;
      transform: translateY(12px);
    }

    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .metal-shine {
    stroke-dasharray: 120 900;
    stroke-dashoffset: 1020;
    animation: metalShine 3s ease-in-out 15.5s 1;
  }

  @keyframes metalShine {
    to {
      stroke-dashoffset: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .assemble,
    .final-title {
      animation: none;
      opacity: 1;
      transform: none;
    }
  }
  /* Apparition progressive de la surface optique */
  .photo-reveal {
    opacity: 0;
    transform-box: fill-box;
    transform-origin: center;
    animation: revealPhoto 0.9s
      cubic-bezier(.16, 1, .3, 1)
      var(--delay) both;
  }

  @keyframes revealPhoto {
    0% {
      opacity: 0;
      transform: scale(.72);
    }

    70% {
      opacity: 1;
      transform: scale(1.035);
    }

    100% {
      opacity: 1;
      transform: scale(1);
    }
  }

/* --------------------------------------------------
   Chat noir : promenade devant le télescope
-------------------------------------------------- */
/*

.cat-patrol {
  opacity: 0;
  transform-box: view-box;
  animation:
    catAppear .8s ease-out 18s forwards,
    catPatrol 16s linear 18.8s infinite;
}

@keyframes catAppear {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

/* Le chat avance puis revient en sens inverse. */
@keyframes catPatrol {
  0% {
    transform: translateX(0px) scaleX(1);
  }

  48% {
    transform: translateX(760px) scaleX(1);
  }

  50% {
    transform: translateX(760px) scaleX(-1);
  }

  98% {
    transform: translateX(0px) scaleX(-1);
  }

  100% {
    transform: translateX(0px) scaleX(1);
  }
}

/* Petit mouvement vertical du corps. */
.cat-body {
  transform-box: fill-box;
  transform-origin: center;
  animation: catBounce .38s ease-in-out infinite alternate;
}

@keyframes catBounce {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(-2px);
  }
}

/* Mouvement alternatif des quatre pattes. */
.cat-leg {
  transform-box: view-box;
  transform-origin: 50% 0%;
  animation: catWalk .38s ease-in-out infinite alternate;
}

.cat-leg-2,
.cat-leg-4 {
  animation-delay: -.38s;
}

@keyframes catWalk {
  from {
    transform: rotate(-13deg);
  }
  to {
    transform: rotate(13deg);
  }
}

/* Queue qui remue doucement. */
.cat-tail {
  transform-box: fill-box;
  transform-origin: 100% 90%;
  animation: catTail 1.3s ease-in-out infinite alternate;
}

@keyframes catTail {
  from {
    transform: rotate(-12deg);
  }
  to {
    transform: rotate(18deg);
  }
}
*/
`

;

// --------------------------------------------------
// 12. Assemblage final du SVG
// --------------------------------------------------

const svg = `
<svg
  xmlns="http://www.w3.org/2000/svg"
  xmlns:xlink="http://www.w3.org/1999/xlink"
  width="${WIDTH}"
  height="${HEIGHT}"
  viewBox="180 80 1440 1160"
>

  <defs>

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

<!-- Texture argentée avec variations métalliques -->
<filter
  id="silverLeaf"
  x="-15%"
  y="-15%"
  width="130%"
  height="130%"
>
  <feTurbulence
    type="fractalNoise"
    baseFrequency="0.035"
    numOctaves="3"
    seed="8"
    result="texture"
  />

  <feColorMatrix
    in="texture"
    type="saturate"
    values="0"
    result="silverTexture"
  />

  <feBlend
    in="SourceGraphic"
    in2="silverTexture"
    mode="soft-light"
  />
</filter>

<!-- Reflets argentés -->
<linearGradient id="silverSurface" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0%" stop-color="#ffffff"/>
  <stop offset="12%" stop-color="#c8cdd1"/>
  <stop offset="27%" stop-color="#f8f9fa"/>
  <stop offset="43%" stop-color="#929ba2"/>
  <stop offset="58%" stop-color="#eef1f3"/>
  <stop offset="76%" stop-color="#aab2b8"/>
  <stop offset="90%" stop-color="#f7f8f9"/>
  <stop offset="100%" stop-color="#858e95"/>
</linearGradient>

<radialGradient id="silverReflection" cx="35%" cy="25%" r="75%">
  <stop offset="0%" stop-color="#ffffff" stop-opacity=".85"/>
  <stop offset="45%" stop-color="#ffffff" stop-opacity=".12"/>
  <stop offset="100%" stop-color="#202a32" stop-opacity=".35"/>
</radialGradient>
<!-- Motif de fines particules argentées -->
<pattern
  id="glitterPattern"
  width="24"
  height="24"
  patternUnits="userSpaceOnUse"
>
  <circle cx="3" cy="5" r="1.1" fill="#ffffff" opacity=".9"/>
  <circle cx="15" cy="3" r=".7" fill="#ffffff" opacity=".7"/>
  <circle cx="21" cy="13" r="1.2" fill="#ffffff" opacity=".8"/>
  <circle cx="8" cy="18" r=".8" fill="#ffffff" opacity=".65"/>
  <circle cx="17" cy="22" r=".6" fill="#ffffff" opacity=".8"/>
</pattern>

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

  <style>
    ${animationStyles}
  </style>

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

  <!-- 1. Armature arrière -->
  ${rearParts}

  <!-- 2. Socle inférieur -->
  ${animatedPart(baseMarkup, 4.2)}

  <!-- 3. Anneau principal -->
  <g transform="translate(900 485)">
    ${animatedPart(mirrorFrame, 4.8)}
  </g>

  <!-- 4. Renforts reliant les miroirs -->
  <g transform="translate(900 485)">
    ${animatedPart(mirrorSupports, 5.8)}
  </g>

  <!-- 5. Installation progressive des sept miroirs -->
  <g transform="translate(900 485)">
    ${mirrorMarkup}
  </g>

  <!-- 6. Fixations principales -->
  ${animatedPart(mainBolts, 14.6)}
<!-- Chat noir désactivé temporairement -->
  <!-- 7. Titre final -->
  <g class="final-title">
    <text
      x="900"
      y="125"
      text-anchor="middle"
      fill="#e7edf2"
      font-family="Arial, sans-serif"
      font-size="36"
      letter-spacing="7"
    >
    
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
     
    </text>
  </g>

</svg>
`;

// --------------------------------------------------
// 13. Génération du SVG animé
// --------------------------------------------------

fs.mkdirSync(path.dirname(outputSvg), {
  recursive: true,
});

fs.writeFileSync(outputSvg, svg, "utf8");

console.log("Animated GMT SVG generated.");
console.log(`Mirrors: ${mirrorPositions.length}`);
console.log(`Animation duration: ${TOTAL_DURATION}s`);
console.log(`SVG: ${outputSvg}`);
