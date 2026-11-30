import * as THREE from "three";
import { lowPolyMaterial } from "./LowPoly.js";
import { islandRadius } from "./layout.js";
import { C } from "./palette.js";
import { lerp, mulberry32, noise2 } from "../Utils/math.js";

// Green islands: a grassy plateau, a small earth bank, then the beach.
// Rocks: a flat top, a cliff, a ledge and a last drop into the water.
const BANK = 0.05;
const CLIFF = 0.08;
const rockLedge = (isl) => isl.flat + CLIFF + (1 - isl.flat - CLIFF) * 0.45;

/** Height of the (un-noised) ground, `t` being 0 at the centre and 1 at the shoreline. */
export const profile = (isl, t) => {
  const H = isl.height;
  const flat = isl.flat;

  if (t <= flat) return H;

  if (isl.style === "rock") {
    const ledge = rockLedge(isl);
    if (t <= flat + CLIFF) return lerp(H, H * 0.56, (t - flat) / CLIFF);
    if (t <= ledge) return lerp(H * 0.56, H * 0.42, (t - flat - CLIFF) / (ledge - flat - CLIFF));
    if (t <= 1) return H * 0.42 * (1 - Math.pow((t - ledge) / (1 - ledge), 1.3));
    return lerp(0, -2.4, (t - 1) / 0.3);
  }

  const bank = flat + BANK;
  if (t <= bank) return lerp(H, 0.5, (t - flat) / BANK);
  if (t <= 1) return lerp(0.5, 0.03, (t - bank) / (1 - bank));
  if (t <= 1.04) return lerp(0.03, -0.12, (t - 1) / 0.04);
  return lerp(-0.12, -2.4, (t - 1.04) / 0.32);
};

/** A point on the island given an angle and `t` (0 centre … 1 shoreline). */
export const groundPoint = (isl, a, t) => {
  const r = t * islandRadius(isl, a);
  return { x: Math.cos(a) * r, y: profile(isl, t), z: Math.sin(a) * r };
};

export const buildTerrain = (isl) => {
  const random = mulberry32(isl.seed + 0.11);
  const rock = isl.style === "rock";
  const flat = isl.flat;

  // Rings of vertices from the centre out, and what the band between a ring
  // and the next one is made of
  const bands = rock
    ? [
        [0, "top"],
        [flat * 0.55, "top"],
        [flat, "cliff"],
        [flat + CLIFF, "ledge"],
        [rockLedge(isl), "cliff"],
        [(rockLedge(isl) + 1) / 2, "wet"],
        [1.0, "under"],
        [1.1, "under"],
        [1.3, null],
      ]
    : [
        [0, "grass"],
        [0.16, "grass"],
        [0.32, "grass"],
        [0.47, "grass"],
        [0.6, "grass"],
        [flat - 0.07, "rim"],
        [flat, "bank"],
        [flat + BANK, "sand"],
        [0.88, "sand"],
        [0.95, "wet"],
        [1.0, "wet"],
        [1.04, "under"],
        [1.16, "under"],
        [1.36, null],
      ];

  const segments = Math.max(20, Math.round(isl.R * 2.6));

  // Each ring is shifted half a step for nicer triangles
  const grid = bands.map(([t], i) => {
    const ring = [];
    const edge = Math.abs(t - flat) < 1e-6 || (!rock && Math.abs(t - flat - BANK) < 1e-6);
    for (let j = 0; j < segments; j++) {
      const wobble = i === 0 ? 0 : (random() - 0.5) * (edge ? 0.2 : 0.45);
      const a = ((j + (i % 2) * 0.5 + wobble) / segments) * Math.PI * 2;
      let r = t * islandRadius(isl, a);
      let y = profile(isl, t);

      if (rock) {
        if (t > 0 && t < flat) y += (random() - 0.5) * 0.06;
        else if (t > flat && t < 1) {
          y += (random() - 0.5) * 0.3;
          r *= 1 + (random() - 0.5) * 0.07;
        }
      } else if (t > 0 && t < flat - 0.01) y += (random() - 0.5) * 0.05;
      else if (t > flat + BANK + 0.01 && t < 0.97) y += (random() - 0.5) * 0.1;

      ring.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r });
    }
    return ring;
  });

  const positions = [];
  const colors = [];
  const color = new THREE.Color();
  const pick = (list) => list[Math.floor(random() * list.length)];

  // Colours follow a smooth noise so the ground has patches rather than confetti
  const paint = (kind, x, z) => {
    const n = noise2(x * 0.21 + isl.seed * 9.1, z * 0.21 - isl.seed * 4.3);
    const fine = noise2(x * 0.6 - isl.seed * 3.7, z * 0.6 + isl.seed * 6.1);

    if (kind === "grass") color.set(n < 0.36 ? C.grass[1] : n < 0.66 ? C.grass[0] : fine > 0.62 ? C.grassLight : C.grass[2]);
    else if (kind === "rim") color.set(fine > 0.5 ? C.grassDark : C.grass[1]);
    else if (kind === "bank") color.set(fine > 0.5 ? C.earth[0] : C.earth[1]);
    else if (kind === "sand") color.set(n < 0.4 ? C.sand[1] : n < 0.72 ? C.sand[0] : C.sand[2]);
    else if (kind === "wet") color.set(rock ? C.rockDark : C.wetSand);
    else if (kind === "top") color.set(n > 0.6 ? pick(C.grass) : fine > 0.5 ? C.rockTop[0] : C.rockTop[1]);
    else if (kind === "ledge") color.set(fine > 0.5 ? C.rockTop[1] : C.rock[2]);
    else if (kind === "cliff") color.set(n < 0.4 ? C.rock[1] : n < 0.7 ? C.rock[0] : C.rock[2]);
    else color.set(rock ? C.rockDark : C.wetSand);

    // A hint of per-facet variation keeps it hand-made
    color.offsetHSL(0, 0, (random() - 0.5) * 0.028);
  };

  const triangle = (a, b, c, kind) => {
    paint(kind, (a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3);
    for (const v of [a, b, c]) {
      positions.push(v.x, v.y, v.z);
      colors.push(color.r, color.g, color.b);
    }
  };

  for (let i = 0; i < bands.length - 1; i++) {
    const kind = bands[i][1];
    for (let j = 0; j < segments; j++) {
      const k = (j + 1) % segments;
      const a = grid[i][j];
      const b = grid[i][k];
      const c = grid[i + 1][j];
      const d = grid[i + 1][k];
      if (i > 0) triangle(a, b, c, kind);
      triangle(b, d, c, kind);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(geometry, lowPolyMaterial());
  mesh.receiveShadow = true;
  return mesh;
};
