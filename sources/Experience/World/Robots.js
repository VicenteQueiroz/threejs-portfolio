import * as THREE from "three";
import LowPoly, { lowPolyMaterial } from "./LowPoly.js";
import { palletStack } from "./Props.js";
import { C } from "./palette.js";
import { lerp } from "../Utils/math.js";

/**
 * The robots: small animated groups, front towards +X, wheels on y = 0.
 */

/** Wheel with its axle along Z, centred on (x, y, z). */
const wheel = (lp, x, y, z, r, width = 0.14) => {
  lp.cyl(r, r, width, 8, C.black, x, y, z - width / 2, { rx: Math.PI / 2 });
  lp.cyl(r * 0.45, r * 0.45, width + 0.03, 6, C.steelLight, x, y, z - width / 2 - 0.015, { rx: Math.PI / 2 });
};

/** Autonomous mobile robot carrying a tote. */
export const amr = () => {
  const lp = new LowPoly();
  lp.box(1.5, 0.26, 1.05, C.dark, 0, 0.1, 0);
  lp.box(1.54, 0.07, 1.09, C.teal, 0, 0.22, 0);
  lp.box(1.34, 0.08, 0.96, C.orange, 0, 0.36, 0);
  lp.box(0.1, 0.14, 0.86, C.black, 0.76, 0.1, 0);
  // Lidar
  lp.cyl(0.19, 0.19, 0.08, 8, C.steel, 0.48, 0.44, 0);
  lp.cyl(0.15, 0.15, 0.12, 8, C.black, 0.48, 0.52, 0);
  // Tote
  lp.box(0.72, 0.42, 0.66, C.blue, -0.24, 0.44, 0);
  lp.box(0.78, 0.07, 0.72, C.navy, -0.24, 0.82, 0);
  for (const wz of [0.48, -0.48]) wheel(lp, 0, 0.16, wz, 0.16);
  return lp.build();
};

/** Tugger pulling a cart. */
export const tugger = () => {
  const lp = new LowPoly();
  lp.box(1.2, 0.46, 0.86, C.blue, 0, 0.14, 0);
  lp.box(1.24, 0.07, 0.9, C.yellow, 0, 0.26, 0);
  lp.box(0.36, 0.72, 0.7, C.navy, -0.36, 0.6, 0);
  lp.cyl(0.15, 0.15, 0.12, 8, C.black, 0.36, 0.6, 0);
  lp.ball(0.08, C.orange, -0.36, 1.38, 0);
  for (const [wx, wz] of [[0.36, 0.42], [0.36, -0.42], [-0.36, 0.42], [-0.36, -0.42]]) wheel(lp, wx, 0.16, wz, 0.16);

  // Tow bar and cart
  lp.box(0.56, 0.06, 0.08, C.dark, -0.86, 0.24, 0);
  lp.box(1.4, 0.1, 0.96, C.steelLight, -1.86, 0.24, 0);
  for (const [px, pz] of [[-1.22, 0.42], [-1.22, -0.42], [-2.5, 0.42], [-2.5, -0.42]]) {
    lp.box(0.06, 0.7, 0.06, C.steel, px, 0.34, pz);
  }
  lp.box(0.6, 0.46, 0.62, C.cardboard, -1.54, 0.34, 0.06);
  lp.box(0.52, 0.36, 0.52, C.cardboardDark, -2.16, 0.34, -0.1);
  lp.box(0.4, 0.26, 0.4, C.cardboard, -2.12, 0.7, -0.06, { ry: 0.3 });
  for (const [wx, wz] of [[-1.4, 0.44], [-1.4, -0.44], [-2.32, 0.44], [-2.32, -0.44]]) wheel(lp, wx, 0.13, wz, 0.13, 0.1);
  return lp.build();
};

/** Forklift: `userData.forks` goes up and down. */
export const forklift = () => {
  const group = new THREE.Group();

  const lp = new LowPoly();
  lp.box(1.3, 0.56, 0.96, C.yellow, -0.24, 0.16, 0);
  lp.box(0.5, 0.36, 0.98, C.dark, -0.68, 0.72, 0);
  lp.box(0.34, 0.3, 0.6, C.black, -0.1, 0.72, 0);
  // Overhead guard
  for (const [px, pz] of [[0.3, 0.42], [0.3, -0.42], [-0.8, 0.42], [-0.8, -0.42]]) {
    lp.box(0.07, 1.1, 0.07, C.dark, px, 0.72, pz);
  }
  lp.box(1.3, 0.07, 0.98, C.dark, -0.25, 1.8, 0);
  lp.ball(0.09, C.orange, -0.25, 1.95, 0);
  // Mast
  lp.box(0.1, 2.3, 0.1, C.steel, 0.5, 0.06, 0.32);
  lp.box(0.1, 2.3, 0.1, C.steel, 0.5, 0.06, -0.32);
  lp.box(0.1, 0.1, 0.74, C.steel, 0.5, 2.3, 0);
  for (const [wx, wz] of [[0.22, 0.46], [0.22, -0.46]]) wheel(lp, wx, 0.24, wz, 0.24);
  for (const [wx, wz] of [[-0.62, 0.44], [-0.62, -0.44]]) wheel(lp, wx, 0.18, wz, 0.18);
  group.add(lp.build());

  const forks = new LowPoly();
  forks.box(1.05, 0.06, 0.13, C.steel, 1.1, 0, 0.26);
  forks.box(1.05, 0.06, 0.13, C.steel, 1.1, 0, -0.26);
  forks.box(0.08, 0.56, 0.84, C.steel, 0.6, 0, 0);
  palletStack(forks, 1.16, 0.06, 0, 0, 1);
  group.userData.forks = forks.build();
  group.add(group.userData.forks);

  return group;
};

/** Crop sprayer: `userData.mist` holds the jets. */
export const sprayer = () => {
  const group = new THREE.Group();

  const lp = new LowPoly();
  lp.box(1.7, 0.36, 0.96, "#5fae5a", 0, 0.46, 0);
  lp.box(1.74, 0.08, 1.0, C.dark, 0, 0.42, 0);
  // Tank
  lp.cyl(0.46, 0.46, 1.0, 9, C.white, 0.16, 1.28, 0, { rz: Math.PI / 2 });
  lp.cyl(0.14, 0.14, 0.1, 6, "#5fae5a", -0.34, 1.72, 0);
  // Electronics box with the GPS-RTK antenna
  lp.box(0.56, 0.4, 0.74, C.dark, 0.52, 0.82, 0);
  lp.box(0.3, 0.03, 0.5, C.teal, 0.52, 1.22, 0);
  lp.cyl(0.03, 0.03, 0.55, 5, C.dark, 0.6, 1.22, 0.22);
  lp.cyl(0.17, 0.17, 0.07, 8, C.white, 0.6, 1.74, 0.22);
  lp.ball(0.07, C.orange, 0.6, 1.3, -0.24);
  for (const [wx, wz] of [[0.62, 0.56], [0.62, -0.56], [-0.62, 0.56], [-0.62, -0.56]]) wheel(lp, wx, 0.34, wz, 0.34, 0.2);

  // Boom with its nozzles
  lp.box(0.3, 0.08, 0.08, C.dark, -0.95, 0.98, 0);
  lp.box(0.1, 0.1, 4.5, C.dark, -1.08, 0.94, 0);
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    lp.cyl(0.05, 0.08, 0.16, 5, C.yellow, -1.08, 0.8, i * 0.64);
  }
  group.add(lp.build());

  // Spray: translucent cones that flicker
  const mist = new THREE.Group();
  const cone = new THREE.ConeGeometry(0.34, 0.75, 6, 1, true);
  const material = new THREE.MeshBasicMaterial({ color: "#eaffff", transparent: true, opacity: 0.42, depthWrite: false });
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const jet = new THREE.Mesh(cone, material);
    jet.position.set(-1.08, 0.42, i * 0.64);
    mist.add(jet);
  }
  group.userData.mist = mist;
  group.add(mist);

  return group;
};

/** Beach-cleaning rover with a scoop and a flag. */
export const beachRover = () => {
  const lp = new LowPoly();
  lp.box(1.0, 0.3, 0.66, C.orange, 0, 0.22, 0);
  lp.box(0.14, 0.34, 0.86, C.dark, 0.62, 0.06, 0, { rz: -0.4 });
  lp.box(0.46, 0.3, 0.5, C.steel, -0.16, 0.52, 0);
  lp.box(0.3, 0.03, 0.4, C.navy, 0.26, 0.53, 0);
  lp.cyl(0.02, 0.02, 0.85, 4, C.dark, -0.38, 0.52, 0.22);
  lp.box(0.34, 0.2, 0.02, C.red, -0.2, 1.17, 0.22);
  for (const [wx, wz] of [[0.32, 0.4], [0.32, -0.4], [-0.32, 0.4], [-0.32, -0.4]]) wheel(lp, wx, 0.2, wz, 0.2, 0.13);
  return lp.build();
};

/** Robot arm: `userData` has the joints and the block it carries. */
export const robotArm = () => {
  const material = lowPolyMaterial();
  const part = (lp) => {
    const mesh = lp.build();
    mesh.material = material;
    return mesh;
  };

  const arm = new THREE.Group();
  const shoulder = new THREE.Group();
  const elbow = new THREE.Group();
  elbow.position.x = 1.3;
  arm.add(shoulder);
  shoulder.add(elbow);

  shoulder.add(part(new LowPoly().box(1.3, 0.24, 0.26, C.orange, 0.65, -0.12, 0).ball(0.24, C.dark, 0, 0, 0)));
  elbow.add(
    part(
      new LowPoly()
        .box(1.05, 0.19, 0.21, C.orange, 0.52, -0.095, 0)
        .ball(0.2, C.dark, 0, 0, 0)
        .box(0.12, 0.3, 0.38, C.dark, 1.06, -0.15, 0)
    )
  );

  const block = part(new LowPoly().box(0.38, 0.26, 0.38, C.purple, 1.24, -0.33, 0));
  elbow.add(block);

  arm.userData = { shoulder, elbow, block };
  return arm;
};

/** Closed polyline that can be walked at constant speed. */
export class Track {
  constructor(points) {
    this.points = points;
    this.lengths = [0];
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      this.lengths.push(this.lengths[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    this.length = this.lengths[points.length];
  }

  point(s) {
    s = ((s % this.length) + this.length) % this.length;
    let i = 0;
    while (this.lengths[i + 1] < s) i++;
    const a = this.points[i];
    const b = this.points[(i + 1) % this.points.length];
    const t = (s - this.lengths[i]) / (this.lengths[i + 1] - this.lengths[i] || 1);
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  }

  /** Place `object` at distance `s` along the track, looking where it is going. */
  place(object, s, y) {
    const [x, z] = this.point(s);
    const [ax, az] = this.point(s + 0.5);
    object.position.set(x, y, z);
    object.rotation.y = Math.atan2(-(az - z), ax - x);
  }
}

/** Rectangle with rounded corners, centred on (cx, cz). */
export const roundedTrack = (cx, cz, w, d, radius) => {
  const points = [];
  const corners = [
    [cx + w / 2 - radius, cz - d / 2 + radius, -Math.PI / 2],
    [cx + w / 2 - radius, cz + d / 2 - radius, 0],
    [cx - w / 2 + radius, cz + d / 2 - radius, Math.PI / 2],
    [cx - w / 2 + radius, cz - d / 2 + radius, Math.PI],
  ];
  for (const [x, z, start] of corners) {
    for (let i = 0; i <= 6; i++) {
      const a = start + (i / 6) * (Math.PI / 2);
      points.push([x + Math.cos(a) * radius, z + Math.sin(a) * radius]);
    }
  }
  return new Track(points);
};
