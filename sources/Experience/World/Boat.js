import * as THREE from "three";
import { clamp, damp, lerp, smoothstep } from "../Utils/math.js";
import { START, WORLD_RADIUS } from "./layout.js";
import Caravel from "./Caravel.js";

const ACCELERATION = 10;
const REVERSE = 0.5; // backing the sails
const BOOST = 1.6;
const DRAG_FORWARD = 0.8; // top speed = ACCELERATION / DRAG_FORWARD, with a fair wind
const DRAG_SIDE = 3.2; // the keel: higher = less drifting
const TURN_RATE = 1.45;
const HEEL = 0.16; // radians, with a stiff breeze on the beam
const FURL_AFTER = 1.2; // seconds lying still at a mooring before the sails come in

/**
 * How well she sails on each point of sail. `along` is the wind along the
 * hull: 1 = dead astern, 0 = on the beam, -1 = dead ahead. A lateener is at
 * her best with the wind on the beam or the quarter; pinching into it she
 * slows down but never stalls, so every port can be reached without tacking.
 */
const pointOfSail = (along) => {
  const t = (along + 1) / 2;
  return lerp(0.76, 1, smoothstep(0, 0.45, t)) + 0.14 * Math.sin(Math.PI * t) ** 2;
};

export default class Boat {
  constructor(world) {
    this.world = world;
    this.waves = world.waves;
    this.controls = world.controls;

    // Top-down state, everything else is cosmetic
    this.x = START.x;
    this.z = START.z;
    this.heading = START.heading;
    this.vx = 0;
    this.vz = 0;
    this.angVel = 0;
    this.rudder = 0;
    this.speed = 0; // signed, along the hull
    this.throttle = 0;
    this.boosting = false;
    this.idle = 0; // seconds spent lying still at a mooring
    this.tack = 0; // side the mainsail is filled on

    // Three circles along the hull, used by Physics
    this.colliders = [
      { offset: 1.75, r: 0.8 },
      { offset: 0, r: 0.97 },
      { offset: -1.75, r: 0.92 },
    ];

    this.y = 0;
    this.pitch = 0;
    this.roll = 0;
    this.velocity = new THREE.Vector3();

    this.setModel();
  }

  setModel() {
    this.group = new THREE.Group(); // position + heading
    this.tilt = new THREE.Group(); // pitch + roll
    this.group.add(this.tilt);

    this.caravel = new Caravel();
    this.tilt.add(this.caravel.group);

    this.world.scene.add(this.group);
    this.applyTransform();
  }

  get forward() {
    return { x: Math.cos(this.heading), z: -Math.sin(this.heading) };
  }

  reset() {
    this.x = START.x;
    this.z = START.z;
    this.heading = START.heading;
    this.vx = this.vz = this.angVel = 0;
  }

  update(dt) {
    const controls = this.controls;
    const autopilot = this.world.navigator;

    let throttle = controls.throttle;
    let steer = controls.steer;
    let boost = controls.boost;

    if (autopilot.active) {
      throttle = autopilot.command.throttle;
      steer = autopilot.command.steer;
      boost = false;
    }

    this.throttle = throttle;
    this.boosting = boost && throttle > 0;
    this.rudder = damp(this.rudder, steer, 7, dt);

    const fx = Math.cos(this.heading);
    const fz = -Math.sin(this.heading);
    const rx = Math.sin(this.heading); // starboard
    const rz = Math.cos(this.heading);

    // The wind as she feels it: along the hull (1 = dead astern) and across
    // it (1 = blowing from port to starboard)
    const wind = this.world.wind;
    const windAlong = wind.x * fx + wind.z * fz;
    const windAcross = wind.x * rx + wind.z * rz;

    // In port the yards come down and the sails are furled; any order to move
    // sets them again. Before "Set sail" she lies under bare poles.
    const moored = this.world.activeZone !== null && throttle === 0 && Math.abs(this.speed) < 2;
    this.idle = moored ? this.idle + dt : 0;
    const underSail = controls.enabled && this.idle < FURL_AFTER;

    // Split the velocity along / across the hull: the sails push along, the
    // water resists much more across. That difference is the drift.
    let along = this.vx * fx + this.vz * fz;
    let across = this.vx * rx + this.vz * rz;

    // Under sail the push depends on where the wind is and how hard it blows,
    // and there is less of it while the canvas is still coming down
    const canvas = 0.6 + 0.4 * this.caravel.set;
    const power =
      throttle >= 0
        ? ACCELERATION * pointOfSail(windAlong) * (0.8 + 0.25 * wind.strength) * canvas * (this.boosting ? BOOST : 1)
        : ACCELERATION * REVERSE;
    along += throttle * power * dt;
    along *= Math.exp(-DRAG_FORWARD * dt);
    across *= Math.exp(-DRAG_SIDE * dt);

    this.vx = fx * along + rx * across;
    this.vz = fz * along + rz * across;
    this.speed = along;

    // The rudder only bites when water flows past it — plus a little help
    // from the sails so she can still be turned from a standstill.
    let bite = clamp(along / 5, -1, 1);
    if (Math.abs(throttle) > 0.1 && Math.abs(bite) < 0.35) bite = 0.35 * Math.sign(throttle);
    this.angVel = damp(this.angVel, -this.rudder * TURN_RATE * bite, 5, dt);
    this.heading += this.angVel * dt;

    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // Edge of the chart: a current that gently pushes back
    const distance = Math.hypot(this.x, this.z);
    const edge = WORLD_RADIUS - 10;
    if (distance > edge) {
      const push = (distance - edge) * 1.3 * dt;
      this.vx -= (this.x / distance) * push;
      this.vz -= (this.z / distance) * push;
    }

    this.world.physics.resolveBoat(this);

    // The sails are trimmed to the true wind, eased a little by her own way;
    // the pennants show everything that blows across the deck
    const feltX = wind.x * wind.speed - this.vx * 0.3;
    const feltZ = wind.z * wind.speed - this.vz * 0.3;
    const felt = Math.hypot(feltX, feltZ) || 1;
    const overDeckX = wind.x * wind.speed - this.vx * 0.8;
    const overDeckZ = wind.z * wind.speed - this.vz * 0.8;

    this.caravel.update(dt, {
      wind: {
        along: (feltX * fx + feltZ * fz) / felt,
        across: (feltX * rx + feltZ * rz) / felt,
        strength: wind.strength,
      },
      apparent: {
        along: overDeckX * fx + overDeckZ * fz,
        across: overDeckX * rx + overDeckZ * rz,
      },
      set: underSail,
      sheet: Math.abs(throttle),
      rudder: this.rudder,
    });

    // The mainsail slamming across in a gybe (or a tack) is worth hearing
    const fill = this.caravel.rigs[0].fill;
    if (Math.abs(fill) > 0.3 && Math.sign(fill) !== this.tack) {
      if (this.tack && this.caravel.set > 0.9) this.world.sounds.flap(wind.strength);
      this.tack = Math.sign(fill);
    }

    this.float(dt, windAcross * wind.strength);
    this.applyTransform();
  }

  /** Sit on the waves: sample the water around the hull, lean with it and heel to the wind. */
  float(dt, windAcross) {
    const waves = this.waves;
    const fx = Math.cos(this.heading);
    const fz = -Math.sin(this.heading);
    const rx = Math.sin(this.heading);
    const rz = Math.cos(this.heading);

    const centre = waves.height(this.x, this.z);
    const bow = waves.height(this.x + fx * 2.3, this.z + fz * 2.3);
    const stern = waves.height(this.x - fx * 2.3, this.z - fz * 2.3);
    const starboard = waves.height(this.x + rx * 0.85, this.z + rz * 0.85);
    const port = waves.height(this.x - rx * 0.85, this.z - rz * 0.85);

    const way = clamp(this.speed / 12, -0.3, 1.4);

    // A heavy hull: she lifts her bow a touch under sail, leans away from
    // the wind and out of her turns
    const y = (centre * 2 + bow + stern + starboard + port) / 6;
    const pitch = Math.atan2(bow - stern, 4.6) + way * 0.025;
    const roll =
      -Math.atan2(starboard - port, 1.7) +
      windAcross * this.caravel.draw * HEEL +
      this.angVel * 0.09 * clamp(Math.abs(this.speed) / 8, 0, 1);

    this.y = damp(this.y, y, 9, dt);
    this.pitch = damp(this.pitch, pitch, 5, dt);
    this.roll = damp(this.roll, roll, 3.5, dt);
  }

  applyTransform() {
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.heading;
    this.tilt.rotation.z = this.pitch;
    this.tilt.rotation.x = this.roll;
    this.velocity.set(this.vx, 0, this.vz);
  }
}
