import * as THREE from "three";
import { clamp, damp } from "../Utils/math.js";
import { START, WORLD_RADIUS } from "./layout.js";

// The model is ~8.2 units long with the bow on +X, and was exported
// keel-up — it is flipped back over below.
const SCALE = 0.55;
const MODEL_CENTER_X = -0.31;
const MODEL_WATERLINE = 0.2;

const ACCELERATION = 10;
const REVERSE = 0.5;
const BOOST = 1.6;
const DRAG_FORWARD = 0.8; // top speed = ACCELERATION / DRAG_FORWARD
const DRAG_SIDE = 3.2; // the keel: higher = less drifting
const TURN_RATE = 1.45;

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

    // Three circles along the hull, used by Physics
    this.colliders = [
      { offset: 1.45, r: 0.8 },
      { offset: 0, r: 0.95 },
      { offset: -1.45, r: 0.95 },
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

    const model = this.world.resources.items.boat.scene;
    model.rotation.x = Math.PI;
    model.scale.setScalar(SCALE);
    model.position.set(-MODEL_CENTER_X * SCALE, -MODEL_WATERLINE * SCALE, 0);
    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    this.tilt.add(model);

    // The deck sits below the waterline, so the sea would show through the
    // cockpit. This invisible lid writes depth only, and the sea is drawn
    // after it (renderOrder) — the water gets cut out inside the hull.
    const mask = new THREE.Mesh(
      new THREE.PlaneGeometry(3.86 * SCALE, 3.06 * SCALE).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ colorWrite: false })
    );
    mask.position.set((-1.985 - MODEL_CENTER_X) * SCALE, (1.0 - MODEL_WATERLINE) * SCALE, 0);
    mask.renderOrder = 1;
    this.tilt.add(mask);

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

    // Split the velocity along / across the hull: the engine pushes along,
    // the water resists much more across. That difference is the drift.
    let along = this.vx * fx + this.vz * fz;
    let across = this.vx * rx + this.vz * rz;

    const power = throttle >= 0 ? ACCELERATION * (this.boosting ? BOOST : 1) : ACCELERATION * REVERSE;
    along += throttle * power * dt;
    along *= Math.exp(-DRAG_FORWARD * dt);
    across *= Math.exp(-DRAG_SIDE * dt);

    this.vx = fx * along + rx * across;
    this.vz = fz * along + rz * across;
    this.speed = along;

    // The rudder only bites when water flows past it — plus a little prop
    // wash so the boat can still be turned from a standstill.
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
    this.float(dt);
    this.applyTransform();
  }

  /** Sit on the waves: sample the water around the hull and lean with it. */
  float(dt) {
    const waves = this.waves;
    const fx = Math.cos(this.heading);
    const fz = -Math.sin(this.heading);
    const rx = Math.sin(this.heading);
    const rz = Math.cos(this.heading);

    const centre = waves.height(this.x, this.z);
    const bow = waves.height(this.x + fx * 1.9, this.z + fz * 1.9);
    const stern = waves.height(this.x - fx * 1.9, this.z - fz * 1.9);
    const starboard = waves.height(this.x + rx * 0.8, this.z + rz * 0.8);
    const port = waves.height(this.x - rx * 0.8, this.z - rz * 0.8);

    const planing = clamp(this.speed / 14, -0.3, 1.4);

    const y = (centre * 2 + bow + stern + starboard + port) / 6 + planing * 0.06;
    const pitch = Math.atan2(bow - stern, 3.8) + planing * 0.085 + this.throttle * 0.02;
    const roll = -Math.atan2(starboard - port, 1.6) - this.angVel * 0.2 * clamp(Math.abs(this.speed) / 8, 0, 1);

    this.y = damp(this.y, y, 9, dt);
    this.pitch = damp(this.pitch, pitch, 6, dt);
    this.roll = damp(this.roll, roll, 6, dt);
  }

  applyTransform() {
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.heading;
    this.tilt.rotation.z = this.pitch;
    this.tilt.rotation.x = this.roll;
    this.velocity.set(this.vx, 0, this.vz);
  }
}
