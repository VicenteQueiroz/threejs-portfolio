import * as THREE from "three";
import LowPoly from "./LowPoly.js";
import { C } from "./palette.js";
import { clamp, damp, lerp, smoothstep, wrapAngle } from "../Utils/math.js";

/**
 * A Portuguese caravela latina, the kind that went down the coast of Africa
 * and on to India around 1500: a low waist, a raised sterncastle and two
 * lateen sails carrying the cross of the Order of Christ.
 *
 * Bow towards +X, starboard on +Z, waterline at y = 0, about 5.6 long.
 *
 * The hull and everything bolted to it is one baked mesh. What moves is kept
 * separate: the two yards with their sails, the sheets, the pennants and the
 * rudder. `update()` is fed the wind as the ship feels it and does the rest.
 */

const MAIN_DECK = 0.58;
const QUARTERDECK = 1.12;
const CASTLE = "#bd4a3c";

const MAIN_X = 0.7; // the masts
const MIZZEN_X = -1.75;
const SLOPE = (52 * Math.PI) / 180; // of a hoisted yard
const YARD_SIDE = 0.1; // the yard hangs beside the mast, not through it
const MAX_TRIM = 1.05;
const CROSS = 0.24; // width of the cross on the sail texture

// Where each sheet is made fast
const SHEETS = [
  [-0.95, 1.43, 0],
  [-3.22, 1.76, 0],
];

// Cross-sections from stern to bow. `b` is the half beam, `top` the sterncastle
// rail where there is one, `rake` how far the section leans forward with height.
const STATIONS = [
  { x: -2.7, b: 0.56, keel: -0.28, sheer: 0.98, top: 1.62, rake: -0.1 },
  { x: -2.3, b: 0.72, keel: -0.4, sheer: 0.96, top: 1.56, rake: -0.05 },
  { x: -1.6, b: 0.87, keel: -0.45, sheer: 0.93, top: 1.48, rake: 0 },
  { x: -0.95, b: 0.94, keel: -0.46, sheer: 0.9, top: 1.42, rake: 0 },
  { x: -0.62, b: 0.95, keel: -0.46, sheer: 0.9, top: 0.9, rake: 0 },
  { x: 0.2, b: 0.96, keel: -0.46, sheer: 0.9, top: 0.9, rake: 0 },
  { x: 1.0, b: 0.9, keel: -0.44, sheer: 0.92, top: 0.92, rake: 0 },
  { x: 1.6, b: 0.76, keel: -0.4, sheer: 0.98, top: 0.98, rake: 0.02 },
  { x: 2.1, b: 0.54, keel: -0.28, sheer: 1.08, top: 1.08, rake: 0.06 },
  { x: 2.45, b: 0.3, keel: -0.05, sheer: 1.2, top: 1.2, rake: 0.12 },
  { x: 2.68, b: 0, keel: 0.42, sheer: 1.34, top: 1.34, rake: 0.2 },
];
const CASTLE_STATION = 3; // where the sterncastle ends

// Strakes, from the keel up: tarred bottom, planking, the wale, the upper
// strake and the painted side of the sterncastle
const BANDS = [C.hullDark, C.hullDark, C.hull, C.hullDark, C.hullLight, CASTLE];

/** The outline of a section: [height, half width] from the keel to the rail. */
const outline = (s) => {
  const castle = s.top > s.sheer;
  const heights = [s.keel, s.keel < 0 ? s.keel * 0.5 : s.keel, 0.1, 0.5, 0.62, s.sheer, s.top];
  const widths = [0, 0.68, 0.97, 1, 1, 0.95, castle ? 0.9 : 0.95];
  return heights.map((y, i) => ({ y: Math.max(s.keel, y), z: s.b * widths[i] }));
};

const widthIn = (rows, y) => {
  if (y <= rows[0].y) return 0;
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i];
    const b = rows[i + 1];
    if (y <= b.y) return b.y - a.y < 1e-5 ? b.z : lerp(a.z, b.z, (y - a.y) / (b.y - a.y));
  }
  return rows[rows.length - 1].z;
};

const SECTIONS = STATIONS.map(outline);

/** Half width of the hull at any point along it. */
const hullWidth = (x, y) => {
  for (let i = 0; i < STATIONS.length - 1; i++) {
    const a = STATIONS[i];
    const b = STATIONS[i + 1];
    if (x <= b.x) {
      const t = clamp((x - a.x) / (b.x - a.x), 0, 1);
      return lerp(widthIn(SECTIONS[i], y), widthIn(SECTIONS[i + 1], y), t);
    }
  }
  return 0;
};

/** Loose triangles sorted by colour; each face is turned to look towards `out`. */
class Faces {
  constructor() {
    this.colors = new Map();
  }

  tri(color, a, b, c, out) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const facing = (uy * vz - uz * vy) * out[0] + (uz * vx - ux * vz) * out[1] + (ux * vy - uy * vx) * out[2];

    if (!this.colors.has(color)) this.colors.set(color, []);
    const list = this.colors.get(color);
    if (facing >= 0) list.push(...a, ...b, ...c);
    else list.push(...a, ...c, ...b);
  }

  quad(color, a, b, c, d, out) {
    this.tri(color, a, b, c, out);
    this.tri(color, a, c, d, out);
  }

  addTo(lp) {
    for (const [color, positions] of this.colors) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.computeVertexNormals();
      lp.geo(geometry, color);
    }
  }
}

const buildHull = () => {
  const lp = new LowPoly();
  const faces = new Faces();
  const point = (s, row, side) => [s.x + s.rake * row.y, row.y, side * row.z];

  for (let i = 0; i < STATIONS.length - 1; i++) {
    const a = STATIONS[i];
    const b = STATIONS[i + 1];
    const ra = SECTIONS[i];
    const rb = SECTIONS[i + 1];
    const deck = i < CASTLE_STATION ? QUARTERDECK : MAIN_DECK;

    // Where the deck meets the inside of the bulwark, and the inside of the rail
    const inside = (s, rows) => ({
      foot: Math.max(0, widthIn(rows, deck) - 0.06),
      rail: Math.max(0, rows[6].z - 0.07),
      x: s.x + s.rake * deck,
      xTop: s.x + s.rake * rows[6].y,
      top: rows[6].y,
    });
    const ia = inside(a, ra);
    const ib = inside(b, rb);

    for (const side of [1, -1]) {
      for (let j = 0; j < 6; j++) {
        faces.quad(
          BANDS[j],
          point(a, ra[j], side),
          point(b, rb[j], side),
          point(b, rb[j + 1], side),
          point(a, ra[j + 1], side),
          [0, -0.25, side]
        );
      }

      const railA = [ia.xTop, ia.top, side * ia.rail];
      const railB = [ib.xTop, ib.top, side * ib.rail];
      faces.quad(C.hullLight, [ia.x, deck, side * ia.foot], [ib.x, deck, side * ib.foot], railB, railA, [0, 0.1, -side]);
      faces.quad(C.woodDark, point(a, ra[6], side), point(b, rb[6], side), railB, railA, [0, 1, 0]);
    }

    // Deck planks, running fore and aft
    for (let k = 0; k < 4; k++) {
      const f0 = -1 + k * 0.5;
      const f1 = f0 + 0.5;
      faces.quad(
        C.deck[k % 2],
        [ia.x, deck, ia.foot * f0],
        [ib.x, deck, ib.foot * f0],
        [ib.x, deck, ib.foot * f1],
        [ia.x, deck, ia.foot * f1],
        [0, 1, 0]
      );
    }
  }

  // Transom, and the inside of it above the quarterdeck
  const stern = STATIONS[0];
  const transom = SECTIONS[0];
  for (let j = 0; j < 6; j++) {
    faces.quad(
      BANDS[j],
      point(stern, transom[j], -1),
      point(stern, transom[j], 1),
      point(stern, transom[j + 1], 1),
      point(stern, transom[j + 1], -1),
      [-1, 0, 0]
    );
  }
  {
    const foot = widthIn(transom, QUARTERDECK) - 0.06;
    const rail = transom[6].z - 0.07;
    const x0 = stern.x + stern.rake * QUARTERDECK + 0.07;
    const x1 = stern.x + stern.rake * stern.top + 0.07;
    faces.quad(C.hullLight, [x0, QUARTERDECK, -foot], [x0, QUARTERDECK, foot], [x1, stern.top, rail], [x1, stern.top, -rail], [1, 0, 0]);
    faces.quad(C.woodDark, point(stern, transom[6], -1), point(stern, transom[6], 1), [x1, stern.top, rail], [x1, stern.top, -rail], [0, 1, 0]);
  }

  // Bulkhead under the break of the quarterdeck
  const breakX = STATIONS[CASTLE_STATION].x;
  {
    const rows = SECTIONS[CASTLE_STATION];
    const w0 = widthIn(rows, MAIN_DECK) - 0.06;
    const w1 = widthIn(rows, QUARTERDECK) - 0.06;
    faces.quad(C.hullLight, [breakX, MAIN_DECK, -w0], [breakX, MAIN_DECK, w0], [breakX, QUARTERDECK, w1], [breakX, QUARTERDECK, -w1], [1, 0, 0]);
  }

  faces.addTo(lp);

  // Stem and sternpost
  lp.beam([2.4, -0.1, 0], [2.77, 0.42, 0], 0.06, 0.06, 4, C.hullDark);
  lp.beam([2.77, 0.42, 0], [2.955, 1.34, 0], 0.06, 0.055, 4, C.woodDark);
  lp.beam([2.955, 1.34, 0], [3.03, 1.82, 0], 0.055, 0.035, 4, C.woodDark);
  lp.beam([-2.675, -0.3, 0], [-2.865, 1.62, 0], 0.05, 0.05, 4, C.woodDark);

  // Cabin: door, steps up to the quarterdeck, ports and the stern windows
  lp.box(0.04, 0.42, 0.28, C.hullDark, breakX + 0.01, MAIN_DECK, -0.12);
  lp.box(0.05, 0.06, 0.06, C.gold, breakX + 0.03, MAIN_DECK + 0.2, -0.02);
  lp.box(0.2, 0.36, 0.34, C.wood, breakX + 0.11, MAIN_DECK, 0.5);
  lp.box(0.2, 0.18, 0.34, C.wood, breakX + 0.31, MAIN_DECK, 0.5);
  for (const side of [1, -1]) {
    for (const x of [-1.45, -2.0]) {
      lp.box(0.2, 0.15, 0.05, C.hullDark, x, 0.7, side * (hullWidth(x, 0.78) - 0.005));
    }
    lp.box(0.05, 0.3, 0.28, C.woodDark, -2.825, 1.14, side * 0.2);
    lp.box(0.05, 0.22, 0.2, C.lamp, -2.84, 1.18, side * 0.2);
  }

  // Rail across the break of the quarterdeck
  lp.box(0.06, 0.05, 1.56, C.woodDark, breakX, QUARTERDECK + 0.28, 0);
  for (const z of [-0.72, -0.36, 0, 0.36, 0.72]) lp.box(0.05, 0.28, 0.05, C.hullLight, breakX, QUARTERDECK, z);

  // On deck
  lp.box(0.66, 0.07, 0.58, C.woodDark, 1.5, MAIN_DECK, 0);
  lp.box(0.52, 0.03, 0.44, C.hullDark, 1.5, MAIN_DECK + 0.07, 0);
  for (const [x, z] of [
    [-0.3, -0.55],
    [-0.02, -0.6],
  ]) {
    lp.cyl(0.15, 0.15, 0.34, 7, C.wood, x, MAIN_DECK, z);
    lp.cyl(0.16, 0.16, 0.05, 7, C.dark, x, MAIN_DECK + 0.06, z);
    lp.cyl(0.16, 0.16, 0.05, 7, C.dark, x, MAIN_DECK + 0.23, z);
  }
  lp.box(0.34, 0.26, 0.34, C.cardboard, -0.2, MAIN_DECK, 0.56, { ry: 0.2 });
  lp.ring(0.15, 0.045, C.rope, 1.05, MAIN_DECK + 0.05, 0.52, { segments: 8 });
  // Windlass in the bow
  lp.cyl(0.075, 0.075, 0.6, 6, C.woodDark, 2.05, MAIN_DECK + 0.2, -0.3, { rx: Math.PI / 2 });
  for (const z of [-0.33, 0.33]) lp.box(0.1, 0.3, 0.06, C.hullDark, 2.05, MAIN_DECK, z);
  // Chest on the quarterdeck
  lp.box(0.28, 0.2, 0.42, C.wood, -2.25, QUARTERDECK, -0.26);
  lp.box(0.3, 0.04, 0.44, C.woodDark, -2.25, QUARTERDECK + 0.2, -0.26);

  // Stern lantern
  lp.box(0.05, 0.34, 0.05, C.dark, -2.87, 1.62, 0);
  lp.box(0.17, 0.2, 0.17, C.lamp, -2.87, 1.96, 0);
  lp.cone(0.16, 0.13, 4, C.dark, -2.87, 2.16, 0, { ry: Math.PI / 4 });

  // Spar out over the stern for the mizzen sheet
  lp.beam([-2.6, 1.56, 0], SHEETS[1], 0.04, 0.028, 4, C.woodDark);

  // Masts
  lp.cyl(0.05, 0.09, 4.25, 6, C.wood, MAIN_X, MAIN_DECK - 0.03, 0);
  lp.cyl(0.1, 0.1, 0.07, 6, C.woodDark, MAIN_X, 1.5, 0);
  lp.cyl(0.085, 0.085, 0.07, 6, C.woodDark, MAIN_X, 2.7, 0);
  lp.cyl(0.27, 0.19, 0.24, 8, C.hullLight, MAIN_X, 4.02, 0);
  lp.cyl(0.29, 0.29, 0.05, 8, C.woodDark, MAIN_X, 4.24, 0);
  lp.ball(0.06, C.gold, MAIN_X, 4.84, 0);

  lp.cyl(0.04, 0.07, 2.85, 6, C.wood, MIZZEN_X, QUARTERDECK - 0.03, 0);
  lp.cyl(0.075, 0.075, 0.06, 6, C.woodDark, MIZZEN_X, 2.1, 0);
  lp.ball(0.05, C.gold, MIZZEN_X, 3.98, 0);

  // Shrouds, set a little abaft the masts as on any lateener
  for (const side of [1, -1]) {
    for (const x of [MAIN_X - 0.25, MAIN_X - 0.75]) {
      lp.beam([x, 0.93, side * (hullWidth(x, 0.9) - 0.03)], [MAIN_X, 4.0, side * 0.05], 0.017, 0.017, 3, C.rope);
    }
    const x = MIZZEN_X - 0.4;
    lp.beam([x, 1.5, side * (hullWidth(x, 1.5) - 0.03)], [MIZZEN_X, 3.45, side * 0.04], 0.015, 0.015, 3, C.rope);
  }

  return lp.build();
};

/**
 * Rig
 */

// `height`/`lowered`: where the yard sits on the mast, hoisted and in port.
// `drop`: how far it swings down towards the deck when lowered, `stow`: the
// little sideways angle that lets the lowered yards pass each other.
const RIGS = [
  { x: MAIN_X, height: 3.4, lowered: 2.45, drop: 0.5, stow: 0.07, yard: 5.0, attach: 0.42, clew: [-1.55, -2.05], belly: 0.5, cells: 8, rate: 2.2 },
  { x: MIZZEN_X, height: 3.1, lowered: 2.5, drop: 0.45, stow: -0.07, yard: 3.4, attach: 0.36, clew: [-1.15, -1.2], belly: 0.34, cells: 6, rate: 2.9 },
];

/** Canvas: sailcloth with its seams and the cross of the Order of Christ. */
const makeSailTexture = () => {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");

  context.fillStyle = C.sail;
  context.fillRect(0, 0, size, size);
  context.fillStyle = C.sailShade;
  for (let x = 40; x < size - 8; x += 72) context.fillRect(x, 0, 4, size);

  // The cross takes CROSS of the width
  const half = (size * CROSS) / 2;
  const arm = half * 0.21;
  context.translate(size / 2, size / 2);
  for (let i = 0; i < 4; i++) {
    context.rotate(Math.PI / 2);
    context.fillStyle = C.crimson;
    context.beginPath();
    context.moveTo(-arm, arm);
    context.lineTo(-arm, -half * 0.7);
    context.lineTo(-arm * 2.3, -half);
    context.lineTo(arm * 2.3, -half);
    context.lineTo(arm, -half * 0.7);
    context.lineTo(arm, arm);
    context.closePath();
    context.fill();
  }
  context.fillStyle = C.sail;
  context.fillRect(-arm * 0.36, -half * 0.84, arm * 0.72, half * 1.68);
  context.fillRect(-half * 0.84, -arm * 0.36, half * 1.68, arm * 0.72);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

const dampAngle = (current, target, lambda, dt) => current + wrapAngle(target - current) * (1 - Math.exp(-lambda * dt));

const _up = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

export default class Caravel {
  constructor() {
    this.group = new THREE.Group();
    this.time = 0;

    this.set = 0; // 0 = yards lowered and sails furled, 1 = everything drawing
    this.sheet = 0; // 0 = sheets let fly, 1 = hauled in
    this.side = 1; // which side the sails are on when running before the wind
    this.draw = 0; // how hard the sails are pulling right now, 0 to 1

    this.group.add(buildHull());
    this.setRudder();
    this.setRigs();
    this.setPennants();
  }

  setRudder() {
    // Hung on the raked sternpost
    const hinge = new THREE.Group();
    hinge.position.set(-2.71, 0, 0);
    hinge.rotation.z = 0.1;

    const lp = new LowPoly();
    lp.box(0.4, 1.2, 0.06, C.woodDark, -0.23, -0.34, 0);
    lp.box(0.16, 0.5, 0.07, C.woodDark, -0.11, 0.86, 0);
    lp.box(0.06, 0.05, 0.1, C.dark, -0.04, 0.2, 0);
    lp.box(0.06, 0.05, 0.1, C.dark, -0.04, 0.7, 0);
    this.rudder = lp.build();

    hinge.add(this.rudder);
    this.group.add(hinge);
  }

  setRigs() {
    const texture = makeSailTexture();
    // A little light of its own, as if the sun came through the canvas
    const cloth = new THREE.MeshLambertMaterial({
      map: texture,
      side: THREE.DoubleSide,
      flatShading: true,
      emissive: "#4c4c4c",
      emissiveMap: texture,
    });
    const rope = new THREE.MeshLambertMaterial({ color: C.rope, flatShading: true });
    const line = new THREE.CylinderGeometry(0.014, 0.014, 1, 4).translate(0, 0.5, 0);

    this.rigs = RIGS.map((def, index) => {
      const rig = { ...def, trim: 0, fill: 0, phase: index * 2.1 };

      // boom: slides up the mast and swings round it. lift: tips the yard
      // down towards the deck when it is lowered.
      rig.boom = new THREE.Group();
      rig.boom.position.set(def.x, def.lowered, 0);
      rig.lift = new THREE.Group();
      rig.boom.add(rig.lift);
      this.group.add(rig.boom);

      const dx = -Math.cos(SLOPE);
      const dy = Math.sin(SLOPE);
      const tack = [-dx * def.yard * def.attach, -dy * def.yard * def.attach];
      const peak = [dx * def.yard * (1 - def.attach), dy * def.yard * (1 - def.attach)];
      const clew = def.clew;

      const yard = new LowPoly();
      yard.beam([0, 0, YARD_SIDE], [peak[0], peak[1], YARD_SIDE], 0.06, 0.028, 6, C.woodDark);
      yard.beam([0, 0, YARD_SIDE], [tack[0], tack[1], YARD_SIDE], 0.06, 0.034, 6, C.woodDark);
      yard.ball(0.1, C.rope, 0, 0, YARD_SIDE * 0.5);
      rig.lift.add(yard.build());

      // The cross sits where the sail is widest: the centre of its inscribed
      // circle. The texture is laid flat on the sail, sized to that circle.
      const sides = [Math.hypot(peak[0] - clew[0], peak[1] - clew[1]), Math.hypot(tack[0] - clew[0], tack[1] - clew[1]), def.yard];
      const perimeter = sides[0] + sides[1] + sides[2];
      const centre = [
        (sides[0] * tack[0] + sides[1] * peak[0] + sides[2] * clew[0]) / perimeter,
        (sides[0] * tack[1] + sides[1] * peak[1] + sides[2] * clew[1]) / perimeter,
      ];
      const area = Math.abs((peak[0] - tack[0]) * (clew[1] - tack[1]) - (peak[1] - tack[1]) * (clew[0] - tack[0])) / 2;
      const span = ((2 * area) / perimeter) * 1.5; // of the cross
      const textureSize = span / CROSS;

      // A triangle cut into `cells` rows of small triangles. Row 0 is laced to
      // the yard, the last row is the clew alone.
      const n = def.cells;
      const vertices = [];
      const uvs = [];
      const indices = [];
      const rowStart = [];
      for (let i = 0; i <= n; i++) {
        rowStart.push(vertices.length);
        for (let j = 0; j <= n - i; j++) {
          const c = i / n; // towards the clew
          const b = j / n; // towards the peak
          const a = 1 - b - c; // towards the tack
          const along = a + b > 1e-6 ? b / (a + b) : 0.5;
          const x = a * tack[0] + b * peak[0] + c * clew[0];
          const y = a * tack[1] + b * peak[1] + c * clew[1];

          vertices.push({
            x,
            y,
            // Where on the yard this bit of cloth is gathered when furled
            yardX: lerp(tack[0], peak[0], along),
            yardY: lerp(tack[1], peak[1], along),
            along,
            c,
            // How far it can belly out: nothing at the yard or the clew, most in the middle
            depth: 4 * c * (1 - c) * (0.45 + (0.55 * 4 * a * b) / ((a + b) * (a + b) + 1e-6)),
          });
          uvs.push(0.5 + (x - centre[0]) / textureSize, 0.5 + (y - centre[1]) / textureSize);
        }
      }
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n - i; j++) {
          const p = rowStart[i] + j;
          const q = rowStart[i + 1] + j;
          indices.push(p, p + 1, q);
          if (j < n - i - 1) indices.push(p + 1, q + 1, q);
        }
      }

      const geometry = new THREE.BufferGeometry();
      rig.positions = new THREE.BufferAttribute(new Float32Array(vertices.length * 3), 3);
      rig.positions.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute("position", rig.positions);
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geometry.setIndex(indices);
      rig.vertices = vertices;

      rig.sail = new THREE.Mesh(geometry, cloth);
      rig.sail.castShadow = true;
      rig.sail.frustumCulled = false;
      rig.lift.add(rig.sail);

      rig.sheet = new THREE.Mesh(line, rope);
      rig.sheet.position.fromArray(SHEETS[index]);
      rig.sheet.frustumCulled = false;
      this.group.add(rig.sheet);

      return rig;
    });
  }

  setPennants() {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true });
    const color = new THREE.Color();

    const pennant = (x, y, length, height, segments, colors) => {
      const count = segments * 6;
      const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
      positions.setUsage(THREE.DynamicDrawUsage);
      const colorArray = new Float32Array(count * 3);
      const corners = []; // [distance from the mast 0..1, 0 top / 1 bottom]

      for (let i = 0; i < segments; i++) {
        const s0 = i / segments;
        const s1 = (i + 1) / segments;
        corners.push([s0, 0], [s0, 1], [s1, 1], [s0, 0], [s1, 1], [s1, 0]);
        color.set(colors(i));
        for (let k = 0; k < 6; k++) color.toArray(colorArray, (i * 6 + k) * 3);
      }

      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", positions);
      geometry.setAttribute("color", new THREE.BufferAttribute(colorArray, 3));

      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.position.set(x, y, 0);
      this.group.add(mesh);

      return { mesh, positions, corners, length, height, phase: x * 3.1 };
    };

    this.pennants = [
      pennant(MAIN_X, 4.8, 1.7, 0.36, 10, (i) => (i < 3 ? C.sail : i === 3 ? C.gold : C.crimson)),
      pennant(MIZZEN_X, 3.95, 1.05, 0.26, 7, (i) => (i % 2 ? C.sail : C.crimson)),
    ];
  }

  /**
   * `state`:
   *   wind      { along, across, strength } — the wind the sails feel, as a unit
   *             vector in the ship's frame (+along = from astern, +across =
   *             blowing towards starboard)
   *   apparent  { along, across } — the same for the pennants, in units of speed
   *   set       true to make sail, false to furl and lower the yards
   *   sheet     0 to 1, how hard the sheets are hauled in
   *   rudder    -1 to 1
   */
  update(dt, state) {
    this.time += dt;
    const time = this.time;
    const { wind, apparent } = state;

    // Making sail takes a moment: the yards go up, then the canvas drops
    this.set = clamp(this.set + (state.set ? dt : -dt) / 1.5, 0, 1);
    const hoist = smoothstep(0, 0.6, this.set);
    const open = smoothstep(0.35, 1, this.set);
    this.sheet = damp(this.sheet, state.sheet, 3, dt);

    // Which way a flag would fly: 0 with the wind dead ahead, ±PI dead astern.
    // A sail is trimmed to about half that angle. Dead astern it could be on
    // either side, so it stays where it was until the wind has clearly crossed.
    const flag = Math.atan2(wind.across, -wind.along);
    let trim = clamp(flag * 0.5, -MAX_TRIM, MAX_TRIM);
    if (Math.abs(flag) < 2.75) this.side = flag < 0 ? -1 : 1;
    else trim = this.side * MAX_TRIM;

    let draw = 0;
    this.rigs.forEach((rig, index) => {
      rig.trim = damp(rig.trim, trim * (index ? 0.88 : 1), rig.rate, dt);
      const angle = lerp(rig.stow, rig.trim, hoist);

      rig.boom.position.y = lerp(rig.lowered, rig.height, hoist);
      rig.boom.rotation.y = angle;
      rig.lift.rotation.z = (1 - hoist) * rig.drop;

      // How squarely the wind hits the cloth, signed: which way it bellies
      const pressure = clamp((wind.along * Math.sin(rig.trim) + wind.across * Math.cos(rig.trim)) * 1.5, -1, 1);
      rig.fill = damp(rig.fill, pressure * Math.min(1.15, 0.35 + wind.strength * 0.75), 4, dt);

      const breathing = 1 + 0.07 * Math.sin(time * 2.3 + rig.phase);
      const belly = rig.belly * rig.fill * (0.3 + 0.7 * this.sheet) * breathing * open;
      // A sail with no wind in it, or with its sheet let go, shivers
      const luff = (Math.max(0, 1 - Math.abs(pressure) * 1.6) * 0.75 + (1 - this.sheet) * 0.3) * wind.strength * open;

      this.shapeSail(rig, open, belly, luff);
      this.leadSheet(rig);

      draw += Math.abs(rig.fill) * (0.4 + 0.6 * this.sheet) * open * (index ? 0.35 : 0.65);
    });
    this.draw = draw;

    // Pennants stream downwind of the wind over the deck
    const speed = Math.hypot(apparent.along, apparent.across);
    const downwind = Math.atan2(-apparent.across, apparent.along);
    for (const pennant of this.pennants) {
      pennant.mesh.rotation.y = dampAngle(pennant.mesh.rotation.y, downwind, 3.5, dt);
      this.shapePennant(pennant, speed);
    }

    this.rudder.rotation.y = state.rudder * 0.6;
  }

  shapeSail(rig, open, belly, luff) {
    const positions = rig.positions;
    const time = this.time;
    const reach = lerp(0.1, 1, open); // how far the cloth hangs from the yard
    const gathered = 1 - reach;

    for (let i = 0; i < rig.vertices.length; i++) {
      const v = rig.vertices[i];
      const loose = v.c > 0 ? 1 : 0;

      const x = v.yardX + (v.x - v.yardX) * reach;
      const y = v.yardY + (v.y - v.yardY) * reach - gathered * 0.07 * loose;
      const z =
        YARD_SIDE +
        belly * v.depth +
        luff * 0.09 * Math.sqrt(v.c) * Math.sin(v.x * 4.6 + time * 13 + rig.phase) +
        // Furled: a lumpy roll under the yard
        gathered * 0.05 * loose * Math.sin(v.along * 34 + rig.phase);

      positions.setXYZ(i, x, y, z);
    }
    positions.needsUpdate = true;
  }

  /** Stretch the sheet from its cleat to wherever the clew has got to. */
  leadSheet(rig) {
    const last = rig.vertices.length - 1;
    rig.boom.updateMatrix();
    rig.lift.updateMatrix();
    _a.fromBufferAttribute(rig.positions, last).applyMatrix4(rig.lift.matrix).applyMatrix4(rig.boom.matrix);

    _b.copy(_a).sub(rig.sheet.position);
    const length = _b.length();
    rig.sheet.quaternion.setFromUnitVectors(_up, _b.divideScalar(length));
    rig.sheet.scale.y = length;
  }

  shapePennant(pennant, speed) {
    const { positions, corners, length, height } = pennant;
    const time = this.time;
    const droop = 1 - clamp(speed / 7, 0, 1); // no wind: it hangs down the mast
    const sway = length * (0.09 + 0.07 * clamp(speed / 14, 0, 1));
    const rate = 6 + speed * 0.5;

    for (let i = 0; i < corners.length; i++) {
      const [s, edge] = corners[i];
      const x = length * s * (1 - 0.55 * droop * s);
      const y = -edge * height * (1 - 0.82 * s) - length * 0.8 * droop * s * s;
      const z =
        s * sway * Math.sin(8 * s - rate * time + pennant.phase) +
        s * sway * 0.4 * Math.sin(15 * s - rate * 1.7 * time + pennant.phase);
      positions.setXYZ(i, x, y, z);
    }
    positions.needsUpdate = true;
  }
}
