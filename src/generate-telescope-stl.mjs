
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const outputPath = path.join(
  __dirname,
  "../dist/telescope-primary.md"
);

// ------------------------------------------
// 1. Geometry configuration
// ------------------------------------------

const MIRROR_RADIUS = 42;
const SUPPORT_RADIUS = 46;
const ORBIT_RADIUS = 84;

const MIRROR_THICKNESS = 3;
const SUPPORT_THICKNESS = 7;

const SEGMENTS = 32;

const mirrors = [
  { x: 0, y: 0, index: 0 }
];

for (let i = 0; i < 6; i++) {
  const angle = (-90 + i * 60) * Math.PI / 180;

  mirrors.push({
    x: Math.cos(angle) * ORBIT_RADIUS,
    y: Math.sin(angle) * ORBIT_RADIUS,
    index: i + 1
  });
}

// ------------------------------------------
// 2. STL triangle utilities
// ------------------------------------------

const triangles = [];

function addTriangle(a, b, c) {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];

  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];

  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;

  const length = Math.hypot(nx, ny, nz) || 1;

  nx /= length;
  ny /= length;
  nz /= length;

  triangles.push(`
  facet normal ${nx} ${ny} ${nz}
    outer loop
      vertex ${a.join(" ")}
      vertex ${b.join(" ")}
      vertex ${c.join(" ")}
    endloop
  endfacet`);
}

function addQuad(a, b, c, d) {
  addTriangle(a, b, c);
  addTriangle(a, c, d);
}

// ------------------------------------------
// 3. Cylinder geometry
// ------------------------------------------

function addCylinder(cx, cy, radius, z0, z1) {
  for (let i = 0; i < SEGMENTS; i++) {
    const a1 = (i / SEGMENTS) * Math.PI * 2;
    const a2 = ((i + 1) / SEGMENTS) * Math.PI * 2;

    const p1 = [
      cx + Math.cos(a1) * radius,
      cy + Math.sin(a1) * radius
    ];

    const p2 = [
      cx + Math.cos(a2) * radius,
      cy + Math.sin(a2) * radius
    ];

    const bottom1 = [...p1, z0];
    const bottom2 = [...p2, z0];
    const top1 = [...p1, z1];
    const top2 = [...p2, z1];

    // Side
    addQuad(bottom1, bottom2, top2, top1);

    // Top cap
    addTriangle(
      [cx, cy, z1],
      top1,
      top2
    );

    // Bottom cap
    addTriangle(
      [cx, cy, z0],
      bottom2,
      bottom1
    );
  }
}

// ------------------------------------------
// 4. Rectangular support beams
// ------------------------------------------

function addBeamBetween(p1, p2, width, z0, z1) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;

  const length = Math.hypot(dx, dy);

  const px = -dy / length * width / 2;
  const py = dx / length * width / 2;

  const vertices = [
    [p1.x + px, p1.y + py, z0],
    [p1.x - px, p1.y - py, z0],
    [p2.x - px, p2.y - py, z0],
    [p2.x + px, p2.y + py, z0],

    [p1.x + px, p1.y + py, z1],
    [p1.x - px, p1.y - py, z1],
    [p2.x - px, p2.y - py, z1],
    [p2.x + px, p2.y + py, z1]
  ];

  const [a, b, c, d, e, f, g, h] = vertices;

  // Bottom and top
  addQuad(a, d, c, b);
  addQuad(e, f, g, h);

  // Four sides
  addQuad(a, b, f, e);
  addQuad(b, c, g, f);
  addQuad(c, d, h, g);
  addQuad(d, a, e, h);
}

// ------------------------------------------
// 5. Primary mirror cells
// ------------------------------------------

for (const mirror of mirrors) {
  // Mechanical support behind the mirror
  addCylinder(
    mirror.x,
    mirror.y,
    SUPPORT_RADIUS,
    -SUPPORT_THICKNESS,
    0
  );

  // Primary optical mirror
  addCylinder(
    mirror.x,
    mirror.y,
    MIRROR_RADIUS,
    0,
    MIRROR_THICKNESS
  );
}

// ------------------------------------------
// 6. Rear support framework
// ------------------------------------------

// Connect the central support to the six outer supports
for (let i = 1; i <= 6; i++) {
  addBeamBetween(
    mirrors[0],
    mirrors[i],
    8,
    -15,
    -9
  );
}

// Connect neighboring outer supports
for (let i = 1; i <= 6; i++) {
  const next = i === 6 ? 1 : i + 1;

  addBeamBetween(
    mirrors[i],
    mirrors[next],
    6,
    -15,
    -9
  );
}

// ------------------------------------------
// 7. Generate ASCII STL
// ------------------------------------------

const stl = `
solid gmt_primary_mirror_assembly

${triangles.join("\n")}

endsolid gmt_primary_mirror_assembly
`.trim();

// Embed the STL directly in a Markdown block
const markdown = [
  "```stl",
  stl,
  "```"
].join("\n");

fs.mkdirSync(path.dirname(outputPath), {
  recursive: true
});

fs.writeFileSync(outputPath, markdown, "utf8");

console.log("GMT primary assembly generated.");
console.log("Triangles:", triangles.length);
console.log("Output:", outputPath);
