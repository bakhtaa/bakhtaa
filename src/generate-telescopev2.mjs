import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============================================================
// CONFIGURATION
// ============================================================

const WIDTH = 700;
const HEIGHT = 420;

const CENTER_X = WIDTH / 2;
const CENTER_Y = HEIGHT / 2;

const MIRROR_RADIUS = 82;

// Distance entre le centre du télescope
// et le centre des 6 miroirs extérieurs.
const ORBIT_RADIUS = 105;

// ============================================================
// COULEURS
// ============================================================

const COLORS = {
    background: "#05070d",

    mirrorEdge: "#aeb8c8",
    mirrorInner: "#151b27",

    glow: "#dce8ff",

    star: "#ffffff"
};

// ============================================================
// POSITION DES 7 MIROIRS
// ============================================================
//
// 1 miroir central
// + 6 miroirs autour
//
// Les 6 miroirs sont espacés de 60°.
// ============================================================

const mirrors = [
    {
        x: CENTER_X,
        y: CENTER_Y
    }
];

for (let i = 0; i < 6; i++) {

    const angle =
        (i * Math.PI) / 3;

    const x =
        CENTER_X +
        Math.cos(angle) * ORBIT_RADIUS;

    const y =
        CENTER_Y +
        Math.sin(angle) * ORBIT_RADIUS;

    mirrors.push({
        x,
        y
    });
}

// ============================================================
// FOND
// ============================================================

const background = `
    <rect
        width="${WIDTH}"
        height="${HEIGHT}"
        fill="${COLORS.background}"
    />
`;

// ============================================================
// ÉTOILES
// ============================================================

let starsSvg = "";

function random(min, max) {
    return Math.random() * (max - min) + min;
}

for (let i = 0; i < 120; i++) {

    const x = random(0, WIDTH);
    const y = random(0, HEIGHT);

    const radius = random(0.4, 1.3);
    const opacity = random(0.25, 0.9);

    starsSvg += `
        <circle
            cx="${x.toFixed(2)}"
            cy="${y.toFixed(2)}"
            r="${radius.toFixed(2)}"
            fill="${COLORS.star}"
            opacity="${opacity.toFixed(2)}"
        />
    `;
}

// ============================================================
// MIROIRS
// ============================================================

let mirrorsSvg = "";

mirrors.forEach((mirror, index) => {

    mirrorsSvg += `
        <g
            class="mirror"
            data-mirror="${index}"
            transform="
                translate(${mirror.x}, ${mirror.y})
            "
        >

            <!-- Halo extérieur -->
            <circle
                r="${MIRROR_RADIUS + 8}"
                fill="none"
                stroke="${COLORS.glow}"
                stroke-width="2"
                opacity="0.12"
            />

            <!-- Bord du miroir -->
            <circle
                r="${MIRROR_RADIUS}"
                fill="${COLORS.mirrorInner}"
                stroke="${COLORS.mirrorEdge}"
                stroke-width="3"
            />

            <!-- Surface intérieure -->
            <circle
                r="${MIRROR_RADIUS - 6}"
                fill="none"
                stroke="${COLORS.glow}"
                stroke-width="1"
                opacity="0.2"
            />

        </g>
    `;
});

// ============================================================
// SVG FINAL
// ============================================================

const svg = `
<svg
    xmlns="http://www.w3.org/2000/svg"
    width="${WIDTH}"
    height="${HEIGHT}"
    viewBox="0 0 ${WIDTH} ${HEIGHT}"
>

    <defs>

        <!-- Glow léger autour des miroirs -->
        <filter
            id="mirror-glow"
            x="-100%"
            y="-100%"
            width="300%"
            height="300%"
        >
            <feGaussianBlur
                stdDeviation="5"
                result="blur"
            />

            <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
            </feMerge>
        </filter>

    </defs>

    <!-- ================================================= -->
    <!-- BACKGROUND -->
    <!-- ================================================= -->

    ${background}

    <!-- ================================================= -->
    <!-- STARS -->
    <!-- ================================================= -->

    <g class="stars">
        ${starsSvg}
    </g>

    <!-- ================================================= -->
    <!-- TELESCOPE -->
    <!-- ================================================= -->

    <g
        class="telescope"
        filter="url(#mirror-glow)"
    >

        ${mirrorsSvg}

    </g>

</svg>
`;

// ============================================================
// ÉCRITURE
// ============================================================

const outputPath = path.join(
    __dirname,
    "../dist/telescope.svg"
);

fs.writeFileSync(
    outputPath,
    svg,
    "utf8"
);

console.log(
    `✓ Telescope generated: ${outputPath}`
);