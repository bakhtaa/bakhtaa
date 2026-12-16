
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const outputPath = path.join(
  __dirname,
  "../dist/telescope-primary.md"
);

// ==================================================
// 1. CONFIGURATION
// ==================================================

const SEGMENTS = 12;

const MIRROR_RADIUS = 42;
const SUPPORT_RADIUS = 46;
const ORBIT_RADIUS = 84;

const BASE_RADIUS = 175;
const RING_RADIUS = 255;

const triangles = [];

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

// ==================================================
// 2. STL UTILITIES
// ==================================================

function fmt(value) {
  return Number(value.toFixed(2)).toString();
}

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}

function normalize(v) {
  const length = Math.hypot(...v) || 1;
  return v.map(value => value / length);
}

function addTriangle(a, b, c) {
  const u = [
    b[0] - a[0],
    b[1] - a[1],
    b[2] - a[2]
  ];

  const v = [
    c[0] - a[0],
    c[1] - a[1],
    c[2] - a[2]
  ];

  const normal = normalize(cross(u, v));

  triangles.push(
  `facet normal ${normal.map(fmt).join(" ")} ` +
  `outer loop ` +
  `vertex ${a.map(fmt).join(" ")} ` +
  `vertex ${b.map(fmt).join(" ")} ` +
  `vertex ${c.map(fmt).join(" ")} ` +
  `endloop endfacet`
);
}

function addQuad(a, b, c, d) {
  addTriangle(a, b, c);
  addTriangle(a, c, d);
}

function addBox(vertices) {
  const [a, b, c, d, e, f, g, h] = vertices;

  addQuad(a, d, c, b);
  addQuad(e, f, g, h);

  addQuad(a, b, f, e);
  addQuad(b, c, g, f);
  addQuad(c, d, h, g);
  addQuad(d, a, e, h);
}

// ==================================================
// 3. CYLINDERS ALONG THE Z AXIS
// ==================================================

function addCylinder(cx, cy, radius, z0, z1, segments = SEGMENTS) {
  for (let i = 0; i < segments; i++) {
    const a1 = (i / segments) * Math.PI * 2;
    const a2 = ((i + 1) / segments) * Math.PI * 2;

    const p1 = [cx + Math.cos(a1) * radius, cy + Math.sin(a1) * radius, z0];
    const p2 = [cx + Math.cos(a2) * radius, cy + Math.sin(a2) * radius, z0];
    const p3 = [cx + Math.cos(a2) * radius, cy + Math.sin(a2) * radius, z1];
    const p4 = [cx + Math.cos(a1) * radius, cy + Math.sin(a1) * radius, z1];

    addQuad(p1, p2, p3, p4);

    addTriangle([cx, cy, z1], p4, p3);
    addTriangle([cx, cy, z0], p2, p1);
  }
}

function addRing(cx, cy, innerRadius, outerRadius, z0, z1, segments = 8) {
  for (let i = 0; i < segments; i++) {
    const a1 = (i / segments) * Math.PI * 2;
    const a2 = ((i + 1) / segments) * Math.PI * 2;

    const ob1 = [cx + Math.cos(a1) * outerRadius, cy + Math.sin(a1) * outerRadius, z0];
    const ob2 = [cx + Math.cos(a2) * outerRadius, cy + Math.sin(a2) * outerRadius, z0];

    const ot1 = [ob1[0], ob1[1], z1];
    const ot2 = [ob2[0], ob2[1], z1];

    const ib1 = [cx + Math.cos(a1) * innerRadius, cy + Math.sin(a1) * innerRadius, z0];
    const ib2 = [cx + Math.cos(a2) * innerRadius, cy + Math.sin(a2) * innerRadius, z0];

    const it1 = [ib1[0], ib1[1], z1];
    const it2 = [ib2[0], ib2[1], z1];

    // Face extérieure
    addQuad(ob1, ob2, ot2, ot1);

    // Face intérieure
    addQuad(ib2, ib1, it1, it2);

    // Face supérieure
    addQuad(ot1, ot2, it2, it1);

    // Face inférieure
    addQuad(ob2, ob1, ib1, ib2);
  }
}
// ==================================================
// 4. BEAM BETWEEN ANY TWO 3D POINTS
// ==================================================

function addBeam3D(p1, p2, width, height = width) {
  const direction = normalize([
    p2[0] - p1[0],
    p2[1] - p1[1],
    p2[2] - p1[2]
  ]);

  const reference = Math.abs(direction[1]) < 0.9
    ? [0, 1, 0]
    : [1, 0, 0];

  const u = normalize(cross(direction, reference));
  const v = normalize(cross(direction, u));

  const offsetU = u.map(x => x * width / 2);
  const offsetV = v.map(x => x * height / 2);

  function point(origin, signU, signV) {
    return [
      origin[0] + signU * offsetU[0] + signV * offsetV[0],
      origin[1] + signU * offsetU[1] + signV * offsetV[1],
      origin[2] + signU * offsetU[2] + signV * offsetV[2]
    ];
  }

  const vertices = [
    point(p1, -1, -1),
    point(p1,  1, -1),
    point(p2,  1, -1),
    point(p2, -1, -1),

    point(p1, -1, 1),
    point(p1,  1, 1),
    point(p2,  1, 1),
    point(p2, -1, 1)
  ];

  addBox(vertices);
}

// ==================================================
// 5. CURVED C-RINGS
// ==================================================

function addCRing(y, radius, startAngle, endAngle) {
  const steps = 24;

  for (let i = 0; i < steps; i++) {
    const a1 = (
      startAngle +
      (endAngle - startAngle) * i / steps
    ) * Math.PI / 180;

    const a2 = (
      startAngle +
      (endAngle - startAngle) * (i + 1) / steps
    ) * Math.PI / 180;

    const p1 = [
      radius * Math.cos(a1),
      y,
      radius * Math.sin(a1)
    ];

    const p2 = [
      radius * Math.cos(a2),
      y,
      radius * Math.sin(a2)
    ];

    addBeam3D(p1, p2, 18, 24);
  }
}

// Two large C-shaped elevation supports.
// The lower opening leaves room for the mount.

addCRing(-105, RING_RADIUS, 35, 325);
addCRing(105, RING_RADIUS, 35, 325);

// Cross connections between the two C-rings.

for (const angle of [35, 90, 150, 210, 270, 325]) {
  const rad = angle * Math.PI / 180;

  const pointA = [
    RING_RADIUS * Math.cos(rad),
    -105,
    RING_RADIUS * Math.sin(rad)
  ];

  const pointB = [
    RING_RADIUS * Math.cos(rad),
    105,
    RING_RADIUS * Math.sin(rad)
  ];

  addBeam3D(pointA, pointB, 12, 12);
}

// ==================================================
// 6. BASE AND AZIMUTH SUPPORT
// ==================================================

addCylinder(0, 0, BASE_RADIUS, -235, -215);
addCylinder(0, 0, 115, -215, -190);

// Central support column.

addCylinder(0, 0, 34, -215, -135);

// Four support pillars.

for (const x of [-85, 85]) {
  for (const y of [-65, 65]) {
    addCylinder(x, y, 12, -215, -135);
  }
}

// Connections between base and C-rings.

for (const y of [-105, 105]) {
  addBeam3D(
    [-115, y, -215],
    [-190, y, -130],
    24,
    24
  );

  addBeam3D(
    [115, y, -215],
    [190, y, -130],
    24,
    24
  );
}

// ==================================================
// 7. PRIMARY MIRROR ASSEMBLY
// ==================================================

for (const mirror of mirrors) {
  // Mechanical mirror cell.

  addCylinder(
    mirror.x,
    mirror.y,
    SUPPORT_RADIUS,
    -18,
    -7
  );

  // Optical mirror.

  addCylinder(
    mirror.x,
    mirror.y,
    MIRROR_RADIUS,
    -7,
    0
  );

    // Bague de fixation autour du miroir
  addRing(
    mirror.x,
    mirror.y,
    46,
    51,
    -8,
    -5,
    8
  );

  // Quatre boulons de fixation
  for (let j = 0; j < 4; j++) {
    const angle = (j * Math.PI / 2) + Math.PI / 4;

    const boltX = mirror.x + Math.cos(angle) * 53;
    const boltY = mirror.y + Math.sin(angle) * 53;

    addCylinder(
      boltX,
      boltY,
      2.2,
      -5,
      -2,
      6
    );
  }
}

// Rear radial support beams.

for (let i = 1; i <= 6; i++) {
  addBeam3D(
    [0, 0, -24],
    [mirrors[i].x, mirrors[i].y, -24],
    8,
    8
  );

  const next = i === 6 ? 1 : i + 1;

  addBeam3D(
    [mirrors[i].x, mirrors[i].y, -24],
    [mirrors[next].x, mirrors[next].y, -24],
    6,
    6
  );
}

// ==================================================
// 8. PRIMARY OPTICAL SUPPORT FRAME
// ==================================================

const frameRadius = 155;

addCylinder(0, 0, frameRadius, -38, -30);

for (let i = 0; i < 12; i++) {
  const angle = i * Math.PI / 6;

  const x = Math.cos(angle) * frameRadius;
  const y = Math.sin(angle) * frameRadius;

  addBeam3D(
    [x, y, -35],
    [x * 0.85, y * 0.85, 145],
    7,
    7
  );
}

// ==================================================
// 9. UPPER STRUCTURE AND SECONDARY MIRRORS
// ==================================================

const secondaryScale = 0.35;
const secondaryCenters = [];

for (const mirror of mirrors) {
  const center = {
    x: mirror.x * secondaryScale,
    y: mirror.y * secondaryScale
  };

  secondaryCenters.push(center);

  // Secondary support cell.

  addCylinder(
    center.x,
    center.y,
    16,
    215,
    222
  );

  // Secondary optical element.

  addCylinder(
    center.x,
    center.y,
    12,
    222,
    225
  );

  // Upper support connecting optical levels.

  addBeam3D(
    [mirror.x, mirror.y, 0],
    [center.x, center.y, 215],
    5,
    5
  );
}

// Upper framework.

addCylinder(0, 0, 58, 200, 207);

for (let i = 0; i < 6; i++) {
  const a = secondaryCenters[i + 1];
  const b = secondaryCenters[(i + 1) % 6 + 1];

  addBeam3D(
    [a.x, a.y, 210],
    [b.x, b.y, 210],
    5,
    5
  );
}

// ==================================================
// 10. GENERATE ASCII STL
// ==================================================

const stl = `
solid giant_magellan_telescope

${triangles.join("\n")}

endsolid giant_magellan_telescope
`.trim();

const markdown = [
  "```stl",
  stl,
  "```"
].join("\n");

fs.mkdirSync(path.dirname(outputPath), {
  recursive: true
});

fs.writeFileSync(outputPath, markdown, "utf8");

console.log("GMT structural model generated.");
console.log("Triangles:", triangles.length);
console.log(
  "File size:",
  (Buffer.byteLength(markdown) / 1024).toFixed(2),
  "KB"
);
console.log("Output:", outputPath);
