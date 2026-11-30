import { islands, islandRadius } from "./layout.js";

/**
 * The wave field, evaluated on the CPU.
 *
 * The exact same sum of sines runs in the sea vertex shader (the parameters
 * are passed as uniforms), so anything that floats can ask "how high is the
 * water here?" and sit right on the rendered surface.
 */
export default class Waves {
  constructor() {
    this.time = 0;

    this.list = [
      { dir: [1, 0.35], length: 27, amp: 0.3, speed: 2.3 },
      { dir: [-0.45, 1], length: 16, amp: 0.17, speed: 1.9 },
      { dir: [0.7, -0.8], length: 10, amp: 0.085, speed: 1.6 },
    ].map((w) => {
      const l = Math.hypot(w.dir[0], w.dir[1]);
      const k = (Math.PI * 2) / w.length;
      return { dx: w.dir[0] / l, dz: w.dir[1] / l, k, amp: w.amp, omega: w.speed * k };
    });
  }

  update(dt) {
    this.time += dt;
  }

  /** Signed distance to the closest shoreline (negative = on land). */
  shoreDistance(x, z) {
    let d = 1e5;
    for (const isl of islands) {
      const dx = x - isl.x;
      const dz = z - isl.z;
      const dc = Math.hypot(dx, dz);
      // Far away: a cheap lower bound is plenty
      if (dc > isl.R * 1.25 + 25) {
        d = Math.min(d, dc - isl.R * 1.19);
        continue;
      }
      d = Math.min(d, dc - islandRadius(isl, Math.atan2(dz, dx)));
    }
    return d;
  }

  /** Waves calm down close to the shore. */
  attenuation(x, z) {
    const t = Math.min(1, Math.max(0, this.shoreDistance(x, z) / 16));
    return 0.2 + 0.8 * t * t * (3 - 2 * t);
  }

  height(x, z) {
    let h = 0;
    for (const w of this.list) {
      h += w.amp * Math.sin(w.k * (w.dx * x + w.dz * z) + w.omega * this.time);
    }
    return h * this.attenuation(x, z);
  }
}
