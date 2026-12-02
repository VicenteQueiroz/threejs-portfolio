/**
 * The chart: where everything is moored.
 *
 * World is Y-up. X points east (screen right), Z points south (towards the
 * camera), so "north" on the minimap is -Z.
 */

export const WORLD_RADIUS = 165;

export const START = { x: 0, z: 22, heading: Math.PI / 2 };

/**
 * Wobbly shoreline shared by the terrain mesh, the physics, the autopilot
 * and the sea shader (see shaders/partials/shore.glsl — keep them in sync).
 */
export const islandRadius = (isl, a) =>
  isl.R *
  (1 +
    0.1 * Math.sin(3 * a + isl.seed) +
    0.06 * Math.sin(5 * a + 1.7 * isl.seed) +
    0.03 * Math.sin(9 * a + 2.3 * isl.seed));

// `id` matches a section in data/cv.js.
//
// `pier`   angle (in the XZ plane) the pier sticks out at: they all point more
//          or less south, so the moored boat ends up below its island on screen.
// `flat`   how much of the radius is the plateau things are built on.
// `scale`  everything standing on the plateau is modelled in "content units"
//          and blown up by this much (see Islands.js).
// `tops`   [x, y, z] of the tall things, relative to the island, so the camera
//          keeps them in frame.
// `pitch`  camera angle once moored, when the default does not suit the island.
const definitions = [
  { id: "about", label: "HOME PORT\nLISBON", x: -42, z: -30, R: 13, seed: 1.3, pier: 1.0, style: "green", height: 1.0, flat: 0.76, scale: 1.3 },
  {
    id: "movai",
    label: "MOV.AI",
    x: 50,
    z: -50,
    R: 18,
    seed: 4.1,
    pier: 2.1,
    style: "green",
    height: 1.0,
    flat: 0.76,
    scale: 1.3,
    tops: [[-9.1, 7.5, -2.2]],
  },
  { id: "antoniq", label: "ANTONIQ\nROBOTICS", x: 95, z: 26, R: 14, seed: 2.2, pier: 2.2, style: "green", height: 1.0, flat: 0.76, scale: 1.3 },
  {
    id: "education",
    label: "TAIPEI\nNTU",
    x: -98,
    z: 6,
    R: 15,
    seed: 5.6,
    pier: 0.95,
    style: "green",
    height: 1.0,
    flat: 0.76,
    scale: 1.3,
    tops: [[-5.5, 15.4, -4.2]],
  },
  {
    id: "skills",
    label: "SKILLS\nREEF",
    x: 24,
    z: 64,
    R: 5,
    seed: 0.7,
    style: "rock",
    height: 1.3,
    flat: 0.5,
    scale: 1,
    zoneRadius: 15,
    frameRadius: 13.2,
    canopy: 1.5,
    pitch: 1.0, // looked at from higher up: the crates are labelled on their lids
  },
  { id: "beyond", label: "BEYOND\nTHE CODE", x: -50, z: 64, R: 10, seed: 3.4, pier: 0.8, style: "green", height: 0.9, flat: 0.76, scale: 1.25 },
  {
    id: "contact",
    label: "CONTACT",
    x: 0,
    z: -112,
    R: 10,
    seed: 6.0,
    pier: Math.PI / 2,
    style: "rock",
    height: 1.6,
    flat: 0.55,
    scale: 1.1,
    frameRadius: 8,
    canopy: 2,
    tops: [[0, 13.9, -1.0]],
  },
];

export const islands = definitions.map((def) => {
  const isl = { ...def };

  if (def.pier !== undefined) {
    const dx = Math.cos(def.pier);
    const dz = Math.sin(def.pier);
    const shore = islandRadius(isl, def.pier);

    isl.pierDir = { x: dx, z: dz };
    isl.shore = shore;
    isl.pierFrom = shore - 2.8;
    isl.pierTo = shore + 4.5;
    isl.zone = { x: def.x + dx * (shore + 9), z: def.z + dz * (shore + 9), r: 7 };
    isl.goal = { x: isl.zone.x, z: isl.zone.z };
  } else {
    isl.zone = { x: def.x, z: def.z, r: def.zoneRadius };
    isl.goal = { x: def.x - def.R - 6, z: def.z + 2 };
  }

  // What the camera frames once moored: a cylinder around what stands on the
  // island, the tall things, and the spot where the boat is.
  const points = [];
  const radius = def.frameRadius ?? def.R * def.flat + 1.2;
  const canopy = def.height + (def.canopy ?? 5);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    points.push([def.x + Math.cos(a) * radius, def.height, def.z + Math.sin(a) * radius]);
    points.push([def.x + Math.cos(a) * radius * 0.85, canopy, def.z + Math.sin(a) * radius * 0.85]);
  }
  for (const [x, y, z] of def.tops ?? []) points.push([def.x + x, y, def.z + z]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    points.push([isl.goal.x + Math.cos(a) * 3, 0.8, isl.goal.z + Math.sin(a) * 3]);
  }
  points.push([isl.goal.x, 5, isl.goal.z]); // her mastheads
  isl.frame = { points, pivot: [def.x, def.height + 1, def.z] };

  return isl;
});

export const islandById = Object.fromEntries(islands.map((isl) => [isl.id, isl]));

/** Rocks sticking out of the open sea: [x, z, radius]. */
export const rocks = [
  [-61, -41, 1.7],
  [-58, -45.5, 1.0],
  [75, -61, 1.9],
  [72, -67, 1.1],
  [113, 11, 1.5],
  [-117, -9, 1.7],
  [-113, -14, 1.0],
  [-66, 78, 1.3],
  [15, -121, 1.5],
  [-14, -122, 1.2],
  [41, 7, 2.1],
  [44.5, 9.5, 1.0],
  [-23, -70, 1.6],
  [70, 96, 1.6],
];

/** Static colliders that are not islands: piers, the pylons of the title gate and the rocks. */
export const segments = [];

for (const isl of islands) {
  if (!isl.pierDir) continue;
  segments.push({
    ax: isl.x + isl.pierDir.x * (isl.pierFrom + 1),
    az: isl.z + isl.pierDir.z * (isl.pierFrom + 1),
    bx: isl.x + isl.pierDir.x * (isl.pierTo - 0.3),
    bz: isl.z + isl.pierDir.z * (isl.pierTo - 0.3),
    r: 1.1,
  });
}

// The job title hangs on a banner between two pylons: a gate to sail through
export const TITLE_GATE = { x: 0, z: 14.5, halfWidth: 5.7 };
for (const side of [-1, 1]) {
  const x = TITLE_GATE.x + side * TITLE_GATE.halfWidth;
  segments.push({ ax: x, az: TITLE_GATE.z, bx: x + 0.01, bz: TITLE_GATE.z, r: 0.6 });
}

for (const [x, z, r] of rocks) {
  segments.push({ ax: x, az: z, bx: x + 0.01, bz: z, r });
}
