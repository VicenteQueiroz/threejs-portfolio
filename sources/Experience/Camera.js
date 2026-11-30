import * as THREE from "three";
import Experience from "./Experience.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { clamp, damp, lerp, smoothstep } from "./Utils/math.js";
import { START } from "./World/layout.js";

const FOV = 38;
const PITCH = 0.92; // radians above the horizon, while sailing
const MOORED_PITCH = 0.74; // lower once moored: buildings show their fronts, not their roofs (islands can override it)
const PITCH_MIN = 0.4;
const PITCH_MAX = 1.3;
const BASE = 32; // default distance to the boat
const OVERVIEW = 105; // distance before "Set sail"
const AHEAD = 3; // keep the boat a little below the middle of the screen
const PADDING = 0.035; // breathing room around a framed island, as a fraction of the screen

const _back = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _north = new THREE.Vector3();
const _goal = new THREE.Vector3();
const _fit = new THREE.Vector3();

export default class Camera {
  constructor(_options) {
    // Options
    this.experience = new Experience();
    this.config = this.experience.config;
    this.debug = this.experience.debug;
    this.targetElement = this.experience.targetElement;
    this.scene = this.experience.scene;

    // "follow" chases the boat, "debug" is a free orbit camera (#debug)
    this.mode = "follow";

    this.subject = null;
    // The point on the water in the middle of the screen
    this.targetEased = new THREE.Vector3(START.x, 0, START.z - 14);
    this.distance = { value: OVERVIEW, base: BASE, min: 16, max: 64 };
    this.yaw = 0;
    this.pitch = PITCH;
    this.started = false;

    // Island being framed (see layout.js: `frame`), how much of the framing is
    // applied (0 while sailing, 1 once moored) and the visitor's zoom on it
    this.focus = null;
    this.moored = 0;
    this.mooredPitch = MOORED_PITCH;
    this.zoom = 1;
    this.clock = 0;

    // Dragging looks around: offsets on top of the default angles
    this.look = { yaw: 0, pitch: 0, dragging: false, used: false };
    this.sway = 0;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Parts of the screen covered by the interface, as fractions of its size.
    // The view is centred in what is left.
    this.insets = { left: 0, right: 0, top: 0, bottom: 0 };

    this.setInstance();
    this.setZoom();
    this.setLook();
    this.setDebug();
  }

  setInstance() {
    this.instance = new THREE.PerspectiveCamera(FOV, this.config.width / this.config.height, 1, 900);
    this.scene.add(this.instance);
    this.place(0);
  }

  setZoom() {
    this.targetElement.addEventListener(
      "wheel",
      (event) => {
        if (this.mode !== "follow") return;
        event.preventDefault();
        this.zoomBy(1 + clamp(event.deltaY, -100, 100) * 0.0012);
      },
      { passive: false }
    );

    // Pinch
    let pinch = 0;
    const spread = (event) =>
      Math.hypot(
        event.touches[0].clientX - event.touches[1].clientX,
        event.touches[0].clientY - event.touches[1].clientY
      );
    this.targetElement.addEventListener(
      "touchstart",
      (event) => {
        if (event.touches.length === 2) pinch = spread(event);
      },
      { passive: true }
    );
    this.targetElement.addEventListener(
      "touchmove",
      (event) => {
        if (event.touches.length !== 2 || !pinch) return;
        const now = spread(event);
        this.zoomBy(pinch / now);
        pinch = now;
      },
      { passive: true }
    );
  }

  zoomBy(factor) {
    // Moored, the zoom is relative to the framing of the island
    if (this.focus && this.moored > 0.5) this.zoom = clamp(this.zoom * factor, 0.3, 1.6);
    else this.distance.base = clamp(this.distance.base * factor, this.distance.min, this.distance.max);
  }

  /** Drag (mouse or one finger) to look around. */
  setLook() {
    const element = this.targetElement;
    const look = this.look;
    const pointers = new Set();
    let lastX = 0;
    let lastY = 0;

    const stop = () => {
      if (!look.dragging) return;
      look.dragging = false;
      element.classList.remove("is-dragging");

      // Keep the angles small so springing back never spins the long way round
      const turns = Math.round(look.yaw / (Math.PI * 2)) * Math.PI * 2;
      look.yaw -= turns;
      this.yaw -= turns;
    };

    element.addEventListener("pointerdown", (event) => {
      if (!this.started || this.mode !== "follow" || event.button > 0) return;
      pointers.add(event.pointerId);

      // A second finger means "pinch", not "look"
      if (pointers.size > 1) return stop();

      look.dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      element.setPointerCapture(event.pointerId);
      element.classList.add("is-dragging");
    });

    element.addEventListener("pointermove", (event) => {
      if (!look.dragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;

      const base = lerp(PITCH, this.mooredPitch, this.moored);
      look.yaw -= dx * 0.0055;
      look.pitch = clamp(look.pitch + dy * 0.004, PITCH_MIN - base, PITCH_MAX - base);
      look.used = true;
    });

    const release = (event) => {
      pointers.delete(event.pointerId);
      stop();
    };
    element.addEventListener("pointerup", release);
    element.addEventListener("pointercancel", release);
  }

  setDebug() {
    this.orbit = { instance: this.instance.clone() };
    this.orbit.controls = new OrbitControls(this.orbit.instance, this.targetElement);
    this.orbit.controls.enabled = false;
    this.orbit.controls.enableDamping = true;
    this.orbit.controls.zoomSpeed = 0.5;

    if (this.debug) {
      const folder = this.debug.addFolder("camera");
      folder.add(this, "mode", ["follow", "debug"]).onChange(() => {
        this.orbit.controls.enabled = this.mode === "debug";
        if (this.mode === "debug") {
          this.orbit.instance.position.copy(this.instance.position);
          this.orbit.controls.target.copy(this.targetEased);
        }
      });
    }
  }

  follow(subject) {
    this.subject = subject;
  }

  /** Swoop down from the overview to the boat. */
  start() {
    this.started = true;
  }

  /** Tell the camera which parts of the screen the interface covers (in pixels). */
  setInsets({ left = 0, right = 0, top = 0, bottom = 0 }) {
    this.insets.left = left / this.config.width;
    this.insets.right = right / this.config.width;
    this.insets.top = top / this.config.height;
    this.insets.bottom = bottom / this.config.height;
  }

  /** Frame an island once the boat slows down next to it, or pass null to just follow. */
  setFocus(island) {
    if (island === this.focus) return;
    this.focus = island;
    if (island) {
      // A new island starts from its default view
      this.mooredPitch = island.pitch ?? MOORED_PITCH;
      this.zoom = 1;
      this.clock = 0;
      this.look.used = false;
      if (!this.look.dragging) this.look.yaw = this.look.pitch = 0;
    }
  }

  /**
   * Where the camera has to be to fit `points` in the part of the screen the
   * interface leaves free, looking along -`back`.
   *
   * Each side of the view is a plane through the camera, so "every point is
   * inside" is four linear constraints on the camera position; the closest
   * position touches both sides horizontally or vertically.
   */
  fit(points, back, right, up, tan, aspect) {
    const insets = this.insets;
    const left = Math.min(0.4, insets.left + PADDING);
    const rightInset = Math.min(0.4, insets.right + PADDING);
    const top = Math.min(0.62, insets.top + PADDING * 1.5);
    const bottom = Math.min(0.9 - top - 0.25, insets.bottom + PADDING);

    const xl = -tan * aspect * (1 - 2 * left);
    const xr = tan * aspect * (1 - 2 * rightInset);
    const yb = -tan * (1 - 2 * bottom);
    const yt = tan * (1 - 2 * top);

    let R = -Infinity;
    let L = Infinity;
    let T = -Infinity;
    let B = Infinity;

    for (const [x, y, z] of points) {
      const a = x * right.x + y * right.y + z * right.z;
      const b = x * up.x + y * up.y + z * up.z;
      const d = -(x * back.x + y * back.y + z * back.z); // depth along the view
      R = Math.max(R, a - xr * d);
      L = Math.min(L, a - xl * d);
      T = Math.max(T, b - yt * d);
      B = Math.min(B, b - yb * d);
    }

    const cd = Math.min((L - R) / (xr - xl), (B - T) / (yt - yb));
    const ca = (R + xr * cd + L + xl * cd) / 2;
    const cb = (T + yt * cd + B + yb * cd) / 2;

    return _fit
      .set(0, 0, 0)
      .addScaledVector(right, ca)
      .addScaledVector(up, cb)
      .addScaledVector(back, -cd);
  }

  place(dt) {
    const subject = this.subject;
    const look = this.look;
    const insets = this.insets;
    const aspect = this.config.width / this.config.height;
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

    // Moored = next to an island and not really moving
    const slow = subject ? 1 - clamp((Math.abs(subject.speed) - 1.5) / 4, 0, 1) : 0;
    const mooring = this.started && this.focus ? slow : 0;
    this.moored = damp(this.moored, mooring, 3.5, dt);
    const moored = smoothstep(0, 1, this.moored);
    if (mooring > 0.5) this.clock += dt;

    // Out at sea the view springs back to north-up
    if (!look.dragging && mooring < 0.5) {
      look.yaw = damp(look.yaw, 0, 2.2, dt);
      look.pitch = damp(look.pitch, 0, 2.2, dt);
    }

    // A slow sway while moored, until the visitor takes over
    this.sway = damp(this.sway, look.used || this.reducedMotion ? 0 : 1, 2, dt);
    const sway = Math.sin(this.clock * 0.24) * 0.13 * this.sway * moored;

    const snappy = look.dragging ? 16 : 5;
    this.yaw = damp(this.yaw, look.yaw + sway, snappy, dt);
    this.pitch = damp(
      this.pitch,
      clamp(lerp(PITCH, this.mooredPitch, moored) + look.pitch, PITCH_MIN, PITCH_MAX),
      snappy,
      dt
    );

    // Camera axes: `back` points from what is looked at towards the camera
    const sinP = Math.sin(this.pitch);
    const cosP = Math.cos(this.pitch);
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const back = _back.set(sinY * cosP, sinP, cosY * cosP);
    const right = _right.set(cosY, 0, -sinY);
    const up = _up.set(-sinP * sinY, cosP, -sinP * cosY);
    const north = _north.set(-sinY, 0, -cosY); // "up the screen", on the water

    // 1. Following the boat. Narrow screens need the camera further away to
    //    keep the same width in view.
    const narrow = aspect < 1.2 ? 1 + (1.2 - aspect) * 0.75 : 1;
    let distance = (this.started ? this.distance.base : OVERVIEW) * narrow;

    const goal = _goal.set(START.x, 0, START.z - 14);
    if (subject) {
      // Look a little ahead of where the boat is going
      const lead = this.started ? 0.4 : 0;
      goal
        .set(subject.x + clamp(subject.vx * lead, -5.5, 5.5), 0, subject.z + clamp(subject.vz * lead, -5.5, 5.5))
        .addScaledVector(north, this.started ? AHEAD : 14);
    }

    // Centre the boat in the part of the screen the interface leaves free
    goal
      .addScaledVector(right, ((insets.right - insets.left) / 2) * 2 * tan * aspect * distance)
      .addScaledVector(north, (((insets.top - insets.bottom) / 2) * 2 * tan * distance) / sinP);

    // 2. Moored: frame the island instead
    if (moored > 0 && this.focus) {
      const frame = this.focus.frame;
      const position = this.fit(frame.points, back, right, up, tan, aspect);

      // Zooming moves the camera towards the middle of the island
      const [px, py, pz] = frame.pivot;
      position.set(
        px + (position.x - px) * this.zoom,
        Math.max(2, py + (position.y - py) * this.zoom),
        pz + (position.z - pz) * this.zoom
      );

      const framed = Math.min(position.y / sinP, 120);
      position.addScaledVector(back, -position.y / sinP); // slide down the view axis to the water

      goal.lerp(position, moored);
      distance = lerp(distance, framed, moored);
    }

    const chase = look.dragging ? 12 : lerp(3.2, 2.4, moored);
    this.targetEased.lerp(goal, 1 - Math.exp(-chase * dt));
    this.distance.value = damp(this.distance.value, distance, !this.started ? 4 : look.dragging ? 10 : lerp(1.3, 2, moored), dt);

    this.instance.position.copy(this.targetEased).addScaledVector(back, this.distance.value);
    this.instance.lookAt(this.targetEased);
  }

  resize() {
    this.instance.aspect = this.config.width / this.config.height;
    this.instance.updateProjectionMatrix();

    this.orbit.instance.aspect = this.instance.aspect;
    this.orbit.instance.updateProjectionMatrix();
  }

  update(dt) {
    if (this.mode === "debug") {
      this.orbit.controls.update();
      this.instance.position.copy(this.orbit.instance.position);
      this.instance.quaternion.copy(this.orbit.instance.quaternion);
    } else {
      this.place(dt);
    }

    this.instance.updateMatrixWorld(); // To be used in projection
  }

  destroy() {
    this.orbit.controls.dispose();
  }
}
