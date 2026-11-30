import * as THREE from "three";
import LowPoly from "./LowPoly.js";
import { rocks } from "./layout.js";
import { C } from "./palette.js";
import { mulberry32 } from "../Utils/math.js";

// Where the dolphins play: [x, z, radius of the circle they swim]
const PODS = [
  [31, -4, 6.5],
  [-43, 11, 6],
  [56, 86, 7],
];

/**
 * Things out at sea that are not islands: rocks (colliders are in layout.js)
 * and pods of dolphins.
 */
export default class Scenery {
  constructor(world) {
    this.world = world;
    this.scene = world.scene;

    this.setRocks();
    this.setDolphins();
  }

  setRocks() {
    const lp = new LowPoly();
    const random = mulberry32(0.31);

    for (const [x, z, r] of rocks) {
      lp.push(x, 0, z, random() * 6);
      // A wet skirt at the waterline, then a pile of boulders
      lp.cyl(r * 0.95, r * 1.12, 0.7, 8, C.rockDark, 0, -0.45, 0);
      lp.ball(r * 0.95, C.rock[0], 0, r * 0.3, 0, { sy: 0.85, rx: 0.3, ry: random() * 3 });
      lp.ball(r * 0.6, C.rock[1], r * 0.55, r * 0.2, r * 0.25, { sy: 0.8, rz: 0.4 });
      lp.ball(r * 0.5, C.rock[2], -r * 0.5, r * 0.15, r * 0.4, { sy: 0.8, rx: 0.7 });
      lp.ball(r * 0.42, C.rockTop[0], -r * 0.05, r * 0.95, -r * 0.1, { sy: 0.7, rz: 0.3 });
      if (r > 1.4) {
        // Something grows even here
        lp.cone(0.09, 0.5, 4, C.leafLight, r * 0.2, r * 0.9, r * 0.25, { rz: 0.2 });
        lp.cone(0.09, 0.42, 4, C.grassDark, r * 0.32, r * 0.86, r * 0.2, { rz: -0.3 });
      }
      lp.pop();
    }

    this.scene.add(lp.build());
  }

  setDolphins() {
    const dolphin = () => {
      const lp = new LowPoly();
      lp.ball(0.8, "#5f87a8", 0, 0, 0, { detail: 1, sx: 1.5, sy: 0.42, sz: 0.44 });
      lp.ball(0.72, "#dfeaf0", 0.08, -0.1, 0, { detail: 1, sx: 1.45, sy: 0.36, sz: 0.38 });
      lp.cone(0.15, 0.5, 6, "#5f87a8", 1.08, -0.02, 0, { rz: -Math.PI / 2 });
      lp.cone(0.22, 0.5, 4, "#4a708f", -0.1, 0.24, 0, { rz: 0.6, sz: 0.3 });
      lp.cone(0.3, 0.6, 4, "#4a708f", -1.05, 0, 0.02, { ry: 0.5, rz: Math.PI / 2, sx: 0.22 });
      lp.cone(0.3, 0.6, 4, "#4a708f", -1.05, 0, -0.02, { ry: -0.5, rz: Math.PI / 2, sx: 0.22 });
      const mesh = lp.build({ receiveShadow: false });
      mesh.scale.setScalar(1.3);
      mesh.rotation.order = "YXZ";
      return mesh;
    };

    this.dolphins = [];
    PODS.forEach(([x, z, radius], pod) => {
      for (let i = 0; i < 3; i++) {
        const mesh = dolphin();
        this.scene.add(mesh);
        this.dolphins.push({
          mesh,
          x,
          z,
          radius: radius + i * 0.9,
          around: (i / 3) * 0.9 + pod * 2.1, // where on the circle
          leap: i * 0.37 + pod * 0.2, // where in the jump
          turn: pod % 2 ? -1 : 1,
          wet: true,
        });
      }
    });
  }

  update() {
    const time = this.world.waves.time;
    const target = this.world.experience.camera.targetEased;

    for (const d of this.dolphins) {
      const speed = 3.2; // along the circle
      const a = d.around + (time * speed * d.turn) / d.radius;
      const x = d.x + Math.cos(a) * d.radius;
      const z = d.z + Math.sin(a) * d.radius;

      // A leap out of the water, then a longer stretch below it
      const phase = (time * 0.42 + d.leap) % 1;
      const arc = Math.sin(phase * Math.PI * 2);
      const y = arc * 1.7 - 0.75;
      const rise = Math.cos(phase * Math.PI * 2) * 1.7 * Math.PI * 2 * 0.42;

      d.mesh.position.set(x, y, z);
      // Swim along the circle, nose following the jump
      d.mesh.rotation.y = -a - (Math.PI / 2) * d.turn;
      d.mesh.rotation.z = Math.atan2(rise, speed);
      d.mesh.visible = y > -1.2;

      // Splash on the way out and on the way back in
      const wet = y < 0.1;
      if (wet !== d.wet && Math.hypot(x - target.x, z - target.z) < 70) this.world.wake.splash(x, z, 0.2);
      d.wet = wet;
    }
  }
}
