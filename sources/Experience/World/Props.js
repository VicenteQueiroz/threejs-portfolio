import { C } from "./palette.js";

/**
 * Scenery props. Each one draws into a LowPoly builder, standing on `y`
 * (most are sunk a hair into the ground so they never float).
 */

/**
 * Plants
 */

export const palm = (lp, x, y, z, { h = 3.6, ry = 0, lean = 0.24, crown = 1 } = {}) => {
  lp.push(x, y - 0.1, z, ry);

  // Trunk: stacked rings, leaning a little more with each one
  const steps = 5;
  const step = h / steps;
  let tx = 0;
  for (let i = 0; i < steps; i++) {
    const tilt = lean * (i / (steps - 1));
    const r = 0.23 - i * 0.022;
    lp.cyl(r - 0.035, r, step + 0.1, 6, i % 2 ? C.trunkDark : C.trunk, tx, i * step, 0, { rz: -tilt });
    tx += Math.sin(tilt) * step;
  }

  // Fronds: a blade rising from the crown, then a second one drooping
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const rise = 0.5 - (i % 2) * 0.25;
    const length = 1.15 * crown;
    const color = i % 2 ? C.leaf : C.leafLight;

    lp.cyl(0.4 * crown, 0.14, length, 4, color, tx, h, 0, { ry: a, rz: -(Math.PI / 2 - rise), sx: 0.2 });
    lp.cone(0.4 * crown, 1.3 * crown, 4, i % 2 ? C.leafDark : C.leaf, tx + Math.cos(a) * Math.cos(rise) * length, h + Math.sin(rise) * length, -Math.sin(a) * Math.cos(rise) * length, {
      ry: a,
      rz: -(Math.PI / 2 + 0.6),
      sx: 0.2,
    });
  }

  lp.ball(0.18, "#6b4a2f", tx + 0.2, h - 0.12, 0.12);
  lp.ball(0.18, "#6b4a2f", tx - 0.14, h - 0.14, -0.16);
  lp.ball(0.16, "#6b4a2f", tx - 0.08, h - 0.16, 0.2);
  lp.pop();
};

/** Round broadleaf tree. Pass `colors` for a jacaranda, an acacia… */
export const tree = (lp, x, y, z, { s = 1, colors = C.canopy, h = 1.3, ry = 0 } = {}) => {
  lp.push(x, y - 0.1, z, ry, s);
  lp.cyl(0.14, 0.24, h + 0.4, 6, C.trunk, 0, 0, 0);
  lp.ball(1.05, colors[0], 0, h + 0.9, 0, { detail: 1, sy: 0.86 });
  lp.ball(0.74, colors[1], 0.66, h + 0.62, 0.36);
  lp.ball(0.72, colors[2], -0.62, h + 0.66, -0.3);
  lp.ball(0.62, colors[1], 0.05, h + 1.55, -0.12);
  lp.pop();
};

/** Flat-topped savannah tree. */
export const acacia = (lp, x, y, z, { s = 1, ry = 0 } = {}) => {
  lp.push(x, y - 0.1, z, ry, s);
  lp.cyl(0.13, 0.22, 1.5, 6, C.trunkDark, 0, 0, 0);
  lp.cyl(0.08, 0.12, 1.3, 5, C.trunkDark, 0, 1.3, 0, { rz: 0.75 });
  lp.cyl(0.08, 0.12, 1.3, 5, C.trunkDark, 0, 1.3, 0, { rz: -0.75 });
  lp.cyl(0.08, 0.12, 1.1, 5, C.trunkDark, 0, 1.4, 0, { rx: 0.6 });
  lp.ball(1.5, C.acacia[0], 0, 2.5, 0, { detail: 1, sy: 0.3 });
  lp.ball(1.0, C.acacia[1], -0.9, 2.3, 0.2, { sy: 0.34 });
  lp.ball(1.0, C.acacia[2], 0.9, 2.35, -0.3, { sy: 0.34 });
  lp.ball(0.8, C.acacia[1], 0.1, 2.75, 0.5, { sy: 0.3 });
  lp.pop();
};

export const pine = (lp, x, y, z, s = 1) => {
  lp.push(x, y - 0.1, z, x * 1.7 + z, s);
  lp.cyl(0.14, 0.2, 0.8, 6, C.trunk, 0, 0, 0);
  lp.cone(1.0, 1.25, 7, C.pine, 0, 0.6, 0);
  lp.cone(0.82, 1.15, 7, C.pineLight, 0, 1.3, 0);
  lp.cone(0.62, 1.05, 7, C.pine, 0, 1.95, 0);
  lp.cone(0.4, 0.9, 7, C.pineLight, 0, 2.6, 0);
  lp.pop();
};

export const cypress = (lp, x, y, z, s = 1) => {
  lp.push(x, y - 0.1, z, x + z * 2.1, s);
  lp.cyl(0.1, 0.14, 0.5, 5, C.trunk, 0, 0, 0);
  lp.cyl(0.42, 0.3, 1.2, 7, C.leafDark, 0, 0.4, 0);
  lp.cone(0.42, 2.2, 7, C.pine, 0, 1.6, 0);
  lp.pop();
};

export const bush = (lp, x, y, z, s = 1, color = C.leaf) => {
  lp.push(x, y, z, x * 2.3 + z * 1.1, s);
  lp.ball(0.48, color, 0, 0.26, 0, { sy: 0.8 });
  lp.ball(0.36, C.leafLight, 0.38, 0.2, 0.14, { sy: 0.8 });
  lp.ball(0.32, C.leafDark, -0.3, 0.18, -0.2, { sy: 0.8 });
  lp.pop();
};

export const tuft = (lp, x, y, z, s = 1) => {
  lp.push(x, y - 0.04, z, x * 3.1 + z * 0.7, s);
  lp.cone(0.09, 0.42, 4, C.grassDark, 0, 0, 0, { rz: 0.2 });
  lp.cone(0.09, 0.5, 4, C.leafLight, 0.1, 0, 0.06, { rz: -0.25 });
  lp.cone(0.08, 0.36, 4, C.grassDark, -0.04, 0, -0.1, { rx: 0.3 });
  lp.pop();
};

const PETALS = ["#ffffff", "#ffd23f", "#ff8fab", "#ff6b4a", "#c3adff"];

export const flowers = (lp, x, y, z, pick = 0) => {
  lp.push(x, y, z, x * 1.9 + z);
  const color = PETALS[pick % PETALS.length];
  for (const [fx, fz, h] of [[0, 0, 0.3], [0.24, 0.1, 0.24], [-0.14, 0.22, 0.27], [0.06, -0.24, 0.22]]) {
    lp.cyl(0.02, 0.02, h, 4, C.leafDark, fx, -0.02, fz);
    lp.ball(0.085, color, fx, h, fz);
  }
  lp.pop();
};

export const boulder = (lp, x, y, z, s = 1, color = C.rock[0]) => {
  lp.ball(0.7 * s, color, x, y + 0.2 * s, z, { sy: 0.7, ry: x * 3.1 + z, rx: 0.3 });
};

/** A few rocks huddled together. */
export const rockPile = (lp, x, y, z, s = 1) => {
  lp.push(x, y, z, x * 0.9 + z * 1.3, s);
  lp.ball(0.62, C.rock[0], 0, 0.2, 0, { sy: 0.72, rx: 0.3 });
  lp.ball(0.42, C.rock[1], 0.6, 0.12, 0.22, { sy: 0.7, rz: 0.5 });
  lp.ball(0.34, C.rock[2], -0.42, 0.1, 0.4, { sy: 0.75, rx: 0.8 });
  lp.pop();
};

/**
 * Street furniture
 */

export const lampPost = (lp, x, y, z, ry = 0) => {
  lp.push(x, y - 0.1, z, ry);
  lp.cyl(0.11, 0.15, 0.3, 6, C.dark, 0, 0, 0);
  lp.cyl(0.05, 0.06, 2.3, 6, C.dark, 0, 0.3, 0);
  lp.box(0.5, 0.06, 0.06, C.dark, 0.2, 2.5, 0);
  lp.cyl(0.14, 0.09, 0.26, 6, C.lamp, 0.42, 2.2, 0);
  lp.cone(0.19, 0.14, 6, C.dark, 0.42, 2.46, 0);
  lp.pop();
};

export const bench = (lp, x, y, z, ry = 0) => {
  lp.push(x, y, z, ry);
  lp.box(1.3, 0.08, 0.42, C.wood, 0, 0.36, 0);
  lp.box(1.3, 0.36, 0.08, C.woodLight, 0, 0.5, -0.2, { rx: -0.2 });
  for (const side of [-1, 1]) lp.box(0.08, 0.38, 0.4, C.dark, side * 0.55, 0, 0);
  lp.pop();
};

/** Post-and-rail fence from (x1, z1) to (x2, z2). */
export const fence = (lp, x1, z1, x2, z2, y, color = C.woodLight) => {
  const length = Math.hypot(x2 - x1, z2 - z1);
  const ry = Math.atan2(-(z2 - z1), x2 - x1);
  const posts = Math.max(2, Math.round(length / 1.1) + 1);

  lp.push(x1, y - 0.05, z1, ry);
  for (let i = 0; i < posts; i++) lp.box(0.12, 0.75, 0.12, color, (i / (posts - 1)) * length, 0, 0);
  lp.box(length, 0.08, 0.06, color, length / 2, 0.52, 0);
  lp.box(length, 0.08, 0.06, color, length / 2, 0.26, 0);
  lp.pop();
};

export const crate = (lp, x, y, z, ry = 0, s = 1, color = C.wood) => {
  lp.push(x, y, z, ry, s);
  lp.box(0.7, 0.7, 0.7, color, 0, 0, 0);
  lp.box(0.74, 0.1, 0.74, C.woodDark, 0, 0.06, 0);
  lp.box(0.74, 0.1, 0.74, C.woodDark, 0, 0.54, 0);
  lp.pop();
};

export const palletStack = (lp, x, y, z, ry = 0, boxes = 2) => {
  lp.push(x, y, z, ry);
  lp.box(1.15, 0.06, 0.95, C.woodLight, 0, 0.1, 0);
  for (const bz of [-0.38, 0, 0.38]) lp.box(1.15, 0.1, 0.12, C.wood, 0, 0, bz);
  lp.box(1.0, 0.52, 0.8, C.cardboard, 0, 0.16, 0);
  lp.box(1.02, 0.07, 0.14, C.cardboardDark, 0, 0.62, 0);
  if (boxes > 1) {
    lp.box(0.62, 0.44, 0.62, C.cardboardDark, -0.12, 0.68, 0.02, { ry: 0.3 });
    lp.box(0.3, 0.26, 0.3, C.cardboard, 0.34, 0.68, -0.18, { ry: -0.2 });
  }
  lp.pop();
};

export const trafficCone = (lp, x, y, z) => {
  lp.box(0.3, 0.04, 0.3, C.orange, x, y, z);
  lp.cone(0.11, 0.4, 6, C.orange, x, y + 0.03, z);
  lp.cyl(0.06, 0.085, 0.09, 6, C.white, x, y + 0.16, z);
};

/**
 * Beach
 */

export const parasol = (lp, x, y, z, color = C.red, tilt = 0.18) => {
  lp.push(x, y, z, x + z);
  lp.cyl(0.035, 0.035, 1.9, 5, C.white, 0, -0.2, 0, { rz: tilt });
  const tx = -Math.sin(tilt) * 1.6;
  lp.cone(1.25, 0.42, 8, color, tx, 1.35, 0, { rz: tilt });
  lp.cone(0.72, 0.3, 8, C.white, tx - Math.sin(tilt) * 0.2, 1.53, 0, { rz: tilt });
  lp.ball(0.07, color, tx - Math.sin(tilt) * 0.5, 1.82, 0);
  lp.pop();
};

export const towel = (lp, x, y, z, ry, color = C.blueLight) => {
  lp.push(x, y, z, ry);
  lp.box(0.7, 0.04, 1.5, color, 0, 0, 0);
  lp.box(0.7, 0.045, 0.2, C.white, 0, 0, 0.4);
  lp.box(0.7, 0.045, 0.2, C.white, 0, 0, -0.4);
  lp.pop();
};

/** Small boat pulled up on the sand, bow towards +X. */
export const rowboat = (lp, x, y, z, ry, color = C.blueLight) => {
  lp.push(x, y, z, ry);
  lp.ball(1, color, 0, 0.3, 0, { detail: 1, sx: 1.5, sy: 0.42, sz: 0.62 });
  lp.box(2.3, 0.08, 0.95, C.woodLight, 0, 0.36, 0, { sx: 1 });
  lp.box(0.16, 0.1, 1.0, C.woodDark, 0.35, 0.42, 0);
  lp.box(0.16, 0.1, 0.92, C.woodDark, -0.5, 0.42, 0);
  lp.box(1.5, 0.05, 0.08, C.wood, 0.1, 0.5, 0.62, { ry: 0.25 });
  lp.pop();
};

/**
 * Buildings
 */

/** Narrow Lisbon townhouse, front door on +Z. */
export const townhouse = (lp, x, y, z, ry, { w = 2.1, h = 2.6, d = 2.0, wall = C.white, roof = C.roof, floors = 2, tiles = null, door = "#7a4a2b" } = {}) => {
  lp.push(x, y - 0.1, z, ry);

  lp.box(w + 0.14, 0.22, d + 0.14, C.stone, 0, 0, 0);
  lp.box(w, h, d, wall, 0, 0.1, 0);
  // Azulejos on the ground floor
  if (tiles) lp.box(w + 0.03, (h / floors) * 0.82, d + 0.03, tiles, 0, 0.22, 0);

  // Roof: ridge parallel to the street, with a chimney
  const top = h + 0.1;
  lp.box(w + 0.34, 0.1, d + 0.34, C.roofDark, 0, top, 0);
  lp.prism(d + 0.34, 0.95, w + 0.34, roof, 0, top + 0.1, 0, { ry: Math.PI / 2 });
  lp.box(0.3, 0.8, 0.3, C.white, w * 0.26, top + 0.3, -d * 0.2);
  lp.box(0.4, 0.09, 0.4, C.roofDark, w * 0.26, top + 1.1, -d * 0.2);

  // Front: door, then a row of windows per floor
  const front = d / 2;
  const floor = h / floors;
  lp.box(0.56, 1.0, 0.07, C.white, -w * 0.22, 0.1, front);
  lp.box(0.44, 0.92, 0.1, door, -w * 0.22, 0.1, front);
  lp.box(0.7, 0.1, 0.26, C.stone, -w * 0.22, 0, front + 0.1);

  for (let f = 0; f < floors; f++) {
    const wy = 0.1 + f * floor + floor * 0.34;
    for (const wx of f === 0 ? [w * 0.22] : [-w * 0.22, w * 0.22]) {
      lp.box(0.54, 0.7, 0.06, C.white, wx, wy - 0.06, front);
      lp.box(0.4, 0.56, 0.09, C.glassDark, wx, wy, front);
      lp.box(0.6, 0.06, 0.14, C.white, wx, wy - 0.1, front + 0.03);
    }
    // One window on each side and at the back, for when the view is turned
    if (f > 0 || floors === 1) {
      for (const side of [-1, 1]) lp.box(0.09, 0.56, 0.4, C.glassDark, (side * w) / 2, wy, 0);
      lp.box(0.4, 0.56, 0.09, C.glassDark, 0, wy, -front);
    }
  }

  lp.pop();
};

/** Simple cottage with a pyramid roof. */
export const cottage = (lp, x, y, z, ry, wall, { w = 2, h = 1.6, d = 2, roof = C.roof, roofH = 1.05 } = {}) => {
  lp.push(x, y - 0.1, z, ry);
  lp.box(w + 0.1, 0.18, d + 0.1, C.stone, 0, 0, 0);
  lp.box(w, h, d, wall, 0, 0.1, 0);
  lp.cone(w * 0.84, roofH, 4, roof, 0, h + 0.1, 0, { ry: Math.PI / 4, sz: d / w });
  lp.box(0.46, 0.85, 0.08, "#7a4a2b", 0, 0.1, d / 2);
  lp.box(0.4, 0.42, 0.06, C.glassDark, -w * 0.3, h * 0.5, d / 2);
  lp.box(0.4, 0.42, 0.06, C.glassDark, w * 0.3, h * 0.5, d / 2);
  lp.box(0.06, 0.42, 0.4, C.glassDark, w / 2, h * 0.5, 0);
  lp.box(0.06, 0.42, 0.4, C.glassDark, -w / 2, h * 0.5, 0);
  lp.box(0.24, 0.6, 0.24, C.white, w * 0.22, h + roofH * 0.4, -d * 0.12);
  lp.pop();
};

/** Lisbon's yellow tram, running along X. */
export const tram = (lp, x, y, z, ry = 0) => {
  lp.push(x, y, z, ry);
  lp.box(2.5, 0.2, 0.8, C.dark, 0, 0.08, 0);
  lp.box(2.9, 0.62, 1.0, C.yellow, 0, 0.26, 0);
  lp.box(2.9, 0.1, 1.04, C.white, 0, 0.84, 0);
  lp.box(2.8, 0.46, 0.96, C.cream, 0, 0.94, 0);
  for (let wx = -1.05; wx <= 1.06; wx += 0.42) lp.box(0.3, 0.34, 1.0, C.dark, wx, 0.98, 0);
  lp.box(0.06, 0.34, 0.7, C.dark, 1.4, 0.98, 0);
  lp.box(0.06, 0.34, 0.7, C.dark, -1.4, 0.98, 0);
  lp.box(3.1, 0.12, 1.1, C.woodDark, 0, 1.4, 0);
  lp.box(2.3, 0.1, 0.7, C.cream, 0, 1.52, 0);
  // Pole to the overhead wire, headlights and bumpers
  lp.cyl(0.025, 0.025, 1.1, 4, C.dark, 0.3, 1.55, 0, { rz: 0.9 });
  for (const side of [-1, 1]) {
    lp.ball(0.09, C.lamp, side * 1.46, 0.5, 0);
    lp.box(0.12, 0.12, 0.9, C.dark, side * 1.5, 0.2, 0);
  }
  lp.pop();
};

/** Striped lighthouse, door on +Z. Returns the height of the lamp room floor. */
export const lighthouse = (lp, x, y, z) => {
  lp.push(x, y - 0.15, z);
  lp.cyl(2.0, 2.3, 0.7, 10, C.rock[0], 0, 0, 0);
  lp.cyl(1.7, 1.8, 0.2, 10, C.rockTop[0], 0, 0.7, 0);

  let top = 0.9;
  for (let i = 0; i < 5; i++) {
    const bottom = 1.5 - i * 0.12;
    lp.cyl(bottom - 0.12, bottom, 1.5, 10, i % 2 ? C.red : C.white, 0, top, 0);
    // Windows winding up the tower
    const a = 0.5 + i * 1.3;
    lp.box(0.3, 0.5, 0.2, C.dark, Math.sin(a) * (bottom - 0.12), top + 0.55, Math.cos(a) * (bottom - 0.12), { ry: a });
    top += 1.5;
  }

  // Gallery with its railing
  lp.cyl(1.45, 1.2, 0.22, 10, C.dark, 0, top, 0);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    lp.cyl(0.03, 0.03, 0.5, 4, C.dark, Math.cos(a) * 1.36, top + 0.2, Math.sin(a) * 1.36);
  }
  lp.ring(1.36, 0.035, C.dark, 0, top + 0.7, 0, { segments: 10 });
  // Lamp room: posts around the lamp (the lamp itself is a glowing mesh)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    lp.cyl(0.05, 0.05, 1.0, 4, C.dark, Math.cos(a) * 0.8, top + 0.2, Math.sin(a) * 0.8);
  }
  lp.cyl(1.0, 0.9, 0.14, 10, C.dark, 0, top + 1.2, 0);
  lp.cone(1.0, 0.85, 10, C.red, 0, top + 1.34, 0);
  lp.ball(0.13, C.dark, 0, top + 2.25, 0);
  lp.cyl(0.02, 0.02, 0.5, 4, C.dark, 0, top + 2.3, 0);

  // Door and steps
  lp.box(0.62, 1.05, 0.14, "#7a4a2b", 0, 0.9, 1.42);
  lp.box(0.74, 0.12, 0.2, C.white, 0, 1.95, 1.42);
  lp.box(1.0, 0.3, 0.6, C.rockTop[1], 0, 0.6, 1.9);
  lp.box(1.2, 0.3, 0.6, C.rockTop[0], 0, 0.3, 2.3);
  lp.pop();

  return y - 0.15 + top + 0.2;
};
