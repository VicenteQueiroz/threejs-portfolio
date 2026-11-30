import { islands, islandRadius, segments } from "./layout.js";

const BOAT_MASS = 1;
const BOAT_INERTIA = 2.6;
const RESTITUTION = 0.3;

/**
 * Small top-down physics, just enough for a boat and things that float:
 * circles against circles, islands (wobbly circles) and piers (capsules).
 */
export default class Physics {
  constructor(world) {
    this.world = world;
    this.bodies = [];
    this.onImpact = null; // (strength, x, z) => {}
  }

  /**
   * body: { x, z, r, mass, vx, vz, yaw, spin, home: { x, z, yaw, k } }
   * `home.k` is the stiffness of the mooring line pulling the body back.
   */
  add(body) {
    body.vx = 0;
    body.vz = 0;
    body.spin = 0;
    body.yaw = body.yaw ?? 0;
    body.hit = 0;
    body.home = { x: body.x, z: body.z, yaw: body.yaw, k: body.mooring ?? 0.4 };
    this.bodies.push(body);
    return body;
  }

  /** Push a circle out of the islands and piers. Returns the contact or null. */
  staticContact(x, z, r) {
    let best = null;

    for (const isl of islands) {
      const dx = x - isl.x;
      const dz = z - isl.z;
      const d = Math.hypot(dx, dz);
      if (d > isl.R * 1.2 + r) continue;

      const limit = islandRadius(isl, Math.atan2(dz, dx)) * 0.985 + r;
      if (d < limit && d > 1e-4) {
        const depth = limit - d;
        if (!best || depth > best.depth) best = { nx: dx / d, nz: dz / d, depth };
      }
    }

    for (const s of segments) {
      const ex = s.bx - s.ax;
      const ez = s.bz - s.az;
      const t = Math.min(1, Math.max(0, ((x - s.ax) * ex + (z - s.az) * ez) / (ex * ex + ez * ez)));
      const dx = x - (s.ax + ex * t);
      const dz = z - (s.az + ez * t);
      const d = Math.hypot(dx, dz);
      const limit = s.r + r;
      if (d < limit && d > 1e-4) {
        const depth = limit - d;
        if (!best || depth > best.depth) best = { nx: dx / d, nz: dz / d, depth };
      }
    }

    return best;
  }

  update(dt, boat) {
    const bodies = this.bodies;

    // Integrate
    for (const b of bodies) {
      const drag = Math.exp(-1.5 * dt);
      b.vx = (b.vx + (b.home.x - b.x) * b.home.k * dt) * drag;
      b.vz = (b.vz + (b.home.z - b.z) * b.home.k * dt) * drag;
      b.x += b.vx * dt;
      b.z += b.vz * dt;

      b.spin = (b.spin + (b.home.yaw - b.yaw) * (b.home.k * 2 + 0.3) * dt) * Math.exp(-1.8 * dt);
      b.yaw += b.spin * dt;
      b.hit *= Math.exp(-3 * dt);
    }

    // Floating things against each other
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const min = a.r + b.r;
        if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
        const d = Math.hypot(dx, dz);
        if (d >= min || d < 1e-4) continue;

        const nx = dx / d;
        const nz = dz / d;
        const total = a.mass + b.mass;
        const overlap = min - d;
        a.x -= nx * overlap * (b.mass / total);
        a.z -= nz * overlap * (b.mass / total);
        b.x += nx * overlap * (a.mass / total);
        b.z += nz * overlap * (a.mass / total);

        const vn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
        if (vn < 0) {
          const j = (-(1 + RESTITUTION) * vn) / (1 / a.mass + 1 / b.mass);
          a.vx -= (j / a.mass) * nx;
          a.vz -= (j / a.mass) * nz;
          b.vx += (j / b.mass) * nx;
          b.vz += (j / b.mass) * nz;
          a.hit = Math.min(1, a.hit + -vn * 0.1);
          b.hit = Math.min(1, b.hit + -vn * 0.1);
        }
      }
    }

    // Floating things against the scenery
    for (const b of bodies) {
      const contact = this.staticContact(b.x, b.z, b.r);
      if (!contact) continue;
      b.x += contact.nx * contact.depth;
      b.z += contact.nz * contact.depth;
      const vn = b.vx * contact.nx + b.vz * contact.nz;
      if (vn < 0) {
        b.vx -= (1 + RESTITUTION) * vn * contact.nx;
        b.vz -= (1 + RESTITUTION) * vn * contact.nz;
      }
    }

    if (boat) this.resolveBoat(boat);
  }

  resolveBoat(boat) {
    const fx = Math.cos(boat.heading);
    const fz = -Math.sin(boat.heading);

    for (const circle of boat.colliders) {
      // Lever arm from the boat's centre to this circle
      const rx = fx * circle.offset;
      const rz = fz * circle.offset;
      const cx = boat.x + rx;
      const cz = boat.z + rz;

      // Islands and piers: the boat bounces off and gets turned away
      const contact = this.staticContact(cx, cz, circle.r);
      if (contact) {
        boat.x += contact.nx * contact.depth;
        boat.z += contact.nz * contact.depth;

        const px = boat.vx + boat.angVel * rz;
        const pz = boat.vz - boat.angVel * rx;
        const vn = px * contact.nx + pz * contact.nz;
        if (vn < 0) {
          const lever = rz * contact.nx - rx * contact.nz;
          const j = (-(1 + RESTITUTION) * vn) / (1 / BOAT_MASS + (lever * lever) / BOAT_INERTIA);
          boat.vx += (j / BOAT_MASS) * contact.nx;
          boat.vz += (j / BOAT_MASS) * contact.nz;
          boat.angVel += (lever * j) / BOAT_INERTIA;
          if (-vn > 1.5 && this.onImpact) this.onImpact(Math.min(1, -vn / 12), cx, cz);
        }
      }

      // Floating things: they get shoved, the boat barely notices
      for (const b of this.bodies) {
        const dx = b.x - cx;
        const dz = b.z - cz;
        const min = b.r + circle.r;
        if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
        const d = Math.hypot(dx, dz);
        if (d >= min || d < 1e-4) continue;

        const nx = dx / d;
        const nz = dz / d;
        b.x += nx * (min - d);
        b.z += nz * (min - d);

        const px = boat.vx + boat.angVel * rz;
        const pz = boat.vz - boat.angVel * rx;
        const vn = (b.vx - px) * nx + (b.vz - pz) * nz;
        if (vn < 0) {
          const lever = rz * nx - rx * nz;
          const j = (-(1 + RESTITUTION) * vn) / (1 / b.mass + 1 / BOAT_MASS + (lever * lever) / BOAT_INERTIA);
          b.vx += (j / b.mass) * nx;
          b.vz += (j / b.mass) * nz;
          boat.vx -= (j / BOAT_MASS) * nx;
          boat.vz -= (j / BOAT_MASS) * nz;
          boat.angVel -= (lever * j) / BOAT_INERTIA;

          // Off-centre hits make things spin
          b.spin += (Math.random() - 0.5) * -vn * 0.5;
          b.hit = Math.min(1, b.hit + -vn * 0.12);
          if (-vn > 1.5 && this.onImpact) this.onImpact(Math.min(1, (-vn / 14) * (0.5 + b.mass)), b.x, b.z);
        }
      }
    }
  }
}
