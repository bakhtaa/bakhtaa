
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outputPath = path.join(__dirname, "../dist/cluster-stars.svg");

// ==========================================
// CONFIGURATION
// ==========================================

const WIDTH = 1200;
const HEIGHT = 200;
const SEED = 20261212;

const STAR_COUNTS = {
  distant: 1050,
  medium: 220,
  bright: 45,
};



// ==========================================
// SEEDED RANDOM GENERATOR
// ==========================================

let seed = SEED;

function random() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

function randomBetween(min, max) {
  return min + random() * (max - min);
}

// Gaussian distribution (Box-Muller)
function gaussian() {
  const u = Math.max(random(), 0.000001);
  const v = random();

  return Math.sqrt(-2 * Math.log(u)) *
    Math.cos(2 * Math.PI * v);
}

// ==========================================
// STAR DISTRIBUTION
// ==========================================

// Stars are distributed across the entire sky,
// with a subtle diagonal concentration.

function starPosition() {
  const x = random() * WIDTH;

  // A broad, subtle diagonal stellar concentration.
 const centerY = HEIGHT * 0.48 + (x - WIDTH / 2) * 0.035;

  const concentrated = random() < 0.58;

  let y;

  if (concentrated) {
    y = centerY + gaussian() * HEIGHT * 0.30;
  } else {
    y = random() * HEIGHT;
  }

  return {
    x: Math.max(0, Math.min(WIDTH, x)),
    y: Math.max(0, Math.min(HEIGHT, y)),
  };
}

// ==========================================
// STAR COLORS
// ==========================================

const STAR_COLORS = [
  "#ffffff",
  "#ffffff",
  "#f8fcff",
  "#eaf6ff",
  "#dceeff",
  "#c8e4ff",
];

function randomStarColor() {
  const value = random();

  if (value < 0.55) return STAR_COLORS[0];
  if (value < 0.72) return STAR_COLORS[1];
  if (value < 0.84) return STAR_COLORS[2];
  if (value < 0.92) return STAR_COLORS[3];
  if (value < 0.97) return STAR_COLORS[4];

  return STAR_COLORS[5];
}

// ==========================================
// ANIMATION PARAMETERS
// ==========================================

function animationAttributes(index) {
  const duration = randomBetween(2, 5).toFixed(2);
  const delay = (-random() * 5).toFixed(2);

  return `
    style="
      --duration:${duration}s;
      --delay:${delay}s;
    "
  `;
}

// ==========================================
// SMALL DISTANT STARS
// ==========================================

function makeDistantStars() {
  return Array.from(
    { length: STAR_COUNTS.distant },
    (_, index) => {
      const { x, y } = starPosition();

      const radius = randomBetween(0.22, 0.65);
      const opacity = randomBetween(0.25, 0.78);
      const color = randomStarColor();

      // Only some stars twinkle.
      const twinkle = random() < 0.35;

      return `
        <circle
          cx="${x.toFixed(2)}"
          cy="${y.toFixed(2)}"
          r="${radius.toFixed(2)}"
          fill="${color}"
          opacity="${opacity.toFixed(2)}"
          ${twinkle ? `class="twinkle" ${animationAttributes(index)}` : ""}
        />
      `;
    }
  ).join("\n");
}

// ==========================================
// MEDIUM STARS
// ==========================================

function makeMediumStars() {
  return Array.from(
    { length: STAR_COUNTS.medium },
    (_, index) => {
      const { x, y } = starPosition();

      const radius = randomBetween(0.7, 1.2);
      const color = randomStarColor();
      const opacity = randomBetween(0.5, 0.9);
      const glow = random() < 0.35;

      return `
        <g class="twinkle" ${animationAttributes(index + 1000)}>

          ${glow ? `
            <circle
              cx="${x.toFixed(2)}"
              cy="${y.toFixed(2)}"
              r="${(radius * 3).toFixed(2)}"
              fill="${color}"
              opacity=".18"
              filter="url(#softGlow)"
            />
          ` : ""}

          <circle
            cx="${x.toFixed(2)}"
            cy="${y.toFixed(2)}"
            r="${radius.toFixed(2)}"
            fill="${color}"
            opacity="${opacity.toFixed(2)}"
          />

        </g>
      `;
    }
  ).join("\n");
}
// ==========================================
// BRIGHT STARS
// ==========================================


function makeBrightStars() {
  return Array.from(
    { length: STAR_COUNTS.bright },
    (_, index) => {
      const { x, y } = starPosition();

      const radius = randomBetween(0.8, 1.5);
      const color = randomStarColor();

      return `
  <g class="bright-star"
     ${animationAttributes(index + 2000)}>

    <!-- Large soft fluorescent halo -->
    <circle
      cx="${x.toFixed(2)}"
      cy="${y.toFixed(2)}"
      r="${(radius * 4).toFixed(2)}"
      fill="#dceeff"
      opacity=".25"
      filter="url(#largeGlow)"
    />

    <!-- Inner glow -->
    <circle
      cx="${x.toFixed(2)}"
      cy="${y.toFixed(2)}"
      r="${(radius * 2).toFixed(2)}"
      fill="#ffffff"
      opacity=".35"
      filter="url(#softGlow)"
    />

    <!-- Main star -->
    <circle
      cx="${x.toFixed(2)}"
      cy="${y.toFixed(2)}"
      r="${radius.toFixed(2)}"
      fill="#ffffff"
    />

    <!-- White fluorescent core -->
    <circle
      cx="${x.toFixed(2)}"
      cy="${y.toFixed(2)}"
      r=".5"
      fill="#ffffff"
    />

  </g>
`;
    }
  ).join("\n");
}

// ==========================================
// PROMINENT STARS WITH DIFFRACTION
// ==========================================




// ==========================================
// GENERATE SVG
// ==========================================

const svg = `
<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="0 0 ${WIDTH} ${HEIGHT}"
  width="${WIDTH}"
  height="${HEIGHT}"
  role="img"
  aria-labelledby="title description"
>

  <title id="title">Natural Animated Star Field</title>

  <desc id="description">
    A realistic field of distant stars with subtle colors,
    stellar diffraction and independent twinkling.
  </desc>

  <defs>

    <!-- Deep space background -->

   <radialGradient id="sky" cx="50%" cy="45%" r="85%">
  <stop offset="0%" stop-color="#1b2b45"/>
  <stop offset="45%" stop-color="#14243b"/>
  <stop offset="75%" stop-color="#0d1b30"/>
  <stop offset="100%" stop-color="#091426"/>
</radialGradient>

    <!-- Subtle atmospheric glow -->

    <radialGradient id="atmosphere">
      <stop offset="0%" stop-color="#7899bd" stop-opacity=".10"/>
      <stop offset="100%" stop-color="#7899bd" stop-opacity="0"/>
    </radialGradient>

    <!-- Gaussian blur for stellar halos -->

    <filter id="softGlow">
      <feGaussianBlur stdDeviation="2"/>
    </filter>

    <filter id="largeGlow">
      <feGaussianBlur stdDeviation="4"/>
    </filter>

    <!-- Animation -->

    <style>

      .twinkle {
  animation: twinkle var(--duration, 3s)
    ease-in-out var(--delay, 0s) infinite;
}

.bright-star {
  animation: brightTwinkle var(--duration, 3s)
    ease-in-out var(--delay, 0s) infinite;
}

@keyframes twinkle {
  0%, 100% {
    opacity: .35;
    filter: brightness(.8);
  }

  50% {
    opacity: 1;
    filter: brightness(2.2);
  }
}

@keyframes brightTwinkle {
  0%, 100% {
    opacity: .45;
    filter: brightness(1);
  }

  35% {
    opacity: 1;
    filter: brightness(2.5);
  }

  65% {
    opacity: .75;
    filter: brightness(1.5);
  }
}

@media (prefers-reduced-motion: reduce) {
  .twinkle,
  .bright-star {
    animation: none;
  }
}

    </style>

  </defs>

  <!-- Background -->

  <rect
    width="${WIDTH}"
    height="${HEIGHT}"
    fill="url(#sky)"
  />


  <!-- Star populations -->

  <g id="distant-stars">
    ${makeDistantStars()}
  </g>

  <g id="medium-stars">
    ${makeMediumStars()}
  </g>

  <g id="bright-stars">
    ${makeBrightStars()}
  </g>

 

</svg>
`;

// ==========================================
// WRITE FILE
// ==========================================

fs.mkdirSync(path.dirname(outputPath), {
  recursive: true,
});

fs.writeFileSync(outputPath, svg, "utf8");

console.log("Natural star field generated!");
console.log(`Output: ${outputPath}`);
console.log(
  `Stars: ${
    STAR_COUNTS.distant +
    STAR_COUNTS.medium +
    STAR_COUNTS.bright
  }`
);

