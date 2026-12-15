import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outputPath = path.join(__dirname, "../dist/telescope.svg");

const WIDTH = 760;
const HEIGHT = 600;

const CENTER_X = WIDTH / 2;
const CENTER_Y = HEIGHT / 2;

const MIRROR_RADIUS = 76;

// Distance entre le centre du miroir central
// et le centre de chacun des six miroirs extérieurs.
const ORBIT_RADIUS = MIRROR_RADIUS * 2 + 3;

const mirrors = [
  { x: CENTER_X, y: CENTER_Y, index: 0 }
];

for (let i = 0; i < 6; i++) {
  const angle = (-90 + i * 60) * Math.PI / 180;

  mirrors.push({
    x: CENTER_X + Math.cos(angle) * ORBIT_RADIUS,
    y: CENTER_Y + Math.sin(angle) * ORBIT_RADIUS,
    index: i + 1
  });
}


function createMirror({ x, y, index }) {
  return `
    <g transform="translate(${x} ${y})">

      <!-- Dark shadow around the segment -->
      <circle
        r="${MIRROR_RADIUS + 7}"
        fill="#030912"
        stroke="#25394b"
        stroke-width="2"
      />

      <!-- Metallic bevel -->
      <circle
        r="${MIRROR_RADIUS + 3}"
        fill="url(#metalGradient)"
        stroke="#8499aa"
        stroke-width="1.2"
      />

      <!-- Main optical surface -->
      <circle
        r="${MIRROR_RADIUS}"
        fill="url(#mirrorGradient)"
        stroke="#9aabba"
        stroke-width="0.8"
      />

      <!-- Reflections restricted to the mirror surface -->
      <g clip-path="url(#mirrorClip${index})">

        <!-- Large soft reflection -->
        <ellipse
          cx="-15"
          cy="-30"
          rx="100"
          ry="35"
          transform="rotate(-32)"
          fill="url(#reflectionGradient)"
          opacity="0.65"
        />

        <!-- Secondary reflection -->
        <ellipse
          cx="40"
          cy="25"
          rx="80"
          ry="18"
          transform="rotate(-32)"
          fill="#b9d0e0"
          opacity="0.09"
        />

        <!-- Subtle curved highlight -->
        <path
          d="M -65 20
             Q -15 -5 25 -22
             Q 45 -30 68 -48"
          fill="none"
          stroke="#e1edf5"
          stroke-width="2"
          opacity="0.12"
        />

        <!-- Soft light variation -->
        <circle
          cx="-20"
          cy="-20"
          r="60"
          fill="url(#surfaceLight)"
          opacity="0.35"
        />

      </g>

      <!-- Fine inner edge -->
      <circle
        r="${MIRROR_RADIUS - 5}"
        fill="none"
        stroke="#c4d5e2"
        stroke-width="0.7"
        opacity="0.17"
      />

    </g>
  `;
}


const clipPaths = mirrors.map(({ x, y, index }) => `
  <clipPath id="mirrorClip${index}">
    <circle
      cx="${x}"
      cy="${y}"
      r="${MIRROR_RADIUS}"
    />
  </clipPath>
`).join("");

const mirrorElements = mirrors.map(createMirror).join("");

const svg = `
<svg
  xmlns="http://www.w3.org/2000/svg"
  width="${WIDTH}"
  height="${HEIGHT}"
  viewBox="0 0 ${WIDTH} ${HEIGHT}"
>

 
<defs>

  <!-- Dark blue background -->
  <radialGradient id="backgroundGradient">
    <stop offset="0%" stop-color="#172b40"/>
    <stop offset="65%" stop-color="#0b1726"/>
    <stop offset="100%" stop-color="#050c16"/>
  </radialGradient>

  <!-- Metallic edge -->
  <linearGradient
    id="metalGradient"
    x1="0"
    y1="0"
    x2="1"
    y2="1"
  >
    <stop offset="0%" stop-color="#d4e0e9"/>
    <stop offset="25%" stop-color="#536d82"/>
    <stop offset="55%" stop-color="#1d3042"/>
    <stop offset="80%" stop-color="#8196a8"/>
    <stop offset="100%" stop-color="#26394c"/>
  </linearGradient>

  <!-- Reflective mirror surface -->
  <radialGradient
    id="mirrorGradient"
    cx="48%"
    cy="35%"
    r="75%"
  >
    <stop offset="0%" stop-color="#8294a3"/>
    <stop offset="35%" stop-color="#566b7d"/>
    <stop offset="70%" stop-color="#293d50"/>
    <stop offset="100%" stop-color="#111d2a"/>
  </radialGradient>

  <!-- Main reflection -->
  <linearGradient
    id="reflectionGradient"
    x1="0"
    y1="0"
    x2="1"
    y2="1"
  >
    <stop offset="0%" stop-color="#dceaf5" stop-opacity="0"/>
    <stop offset="45%" stop-color="#dceaf5" stop-opacity="0.35"/>
    <stop offset="60%" stop-color="#ffffff" stop-opacity="0.55"/>
    <stop offset="100%" stop-color="#dceaf5" stop-opacity="0"/>
  </linearGradient>

  <!-- Soft light variation -->
  <radialGradient id="surfaceLight">
    <stop offset="0%" stop-color="#dceaf5" stop-opacity="0.35"/>
    <stop offset="55%" stop-color="#a9c1d4" stop-opacity="0.12"/>
    <stop offset="100%" stop-color="#7893aa" stop-opacity="0"/>
  </radialGradient>

  <!-- Clipping areas for the seven mirrors -->
  ${clipPaths}

</defs>


  <!-- Background -->
  <rect
    width="${WIDTH}"
    height="${HEIGHT}"
    fill="url(#backgroundGradient)"
  />

  <!-- Very subtle background stars -->
  <g fill="#c7d9e8" opacity="0.32">
    <circle cx="85" cy="95" r="1"/>
    <circle cx="655" cy="110" r="1"/>
    <circle cx="105" cy="470" r="0.8"/>
    <circle cx="680" cy="455" r="1"/>
    <circle cx="570" cy="65" r="0.7"/>
    <circle cx="205" cy="535" r="0.8"/>
    <circle cx="720" cy="300" r="0.7"/>
  </g>

  <!-- Seven primary mirror segments -->
  ${mirrorElements}

</svg>
`;

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, svg.trim(), "utf8");

console.log("Telescope SVG generated:", outputPath);