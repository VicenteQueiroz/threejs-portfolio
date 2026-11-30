import EventEmitter from "../Utils/EventEmitter.js";
import { clamp } from "../Utils/math.js";

const KEYS = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ShiftLeft: "boost",
  ShiftRight: "boost",
};

/**
 * Keyboard + on-screen joystick.
 * Exposes `throttle` (-1 … 1), `steer` (-1 left … 1 right) and `boost`,
 * and triggers "horn", "reset", "mute", "action", "escape" and "manual".
 */
export default class Controls extends EventEmitter {
  constructor() {
    super();

    this.enabled = false;
    this.keys = { up: false, down: false, left: false, right: false, boost: false };
    this.joystick = { active: false, x: 0, y: 0 };
    this.throttle = 0;
    this.steer = 0;
    this.boost = false;

    this.setKeyboard();
    this.setJoystick();
  }

  setKeyboard() {
    window.addEventListener("keydown", (event) => {
      // Never hijack typing or browser shortcuts
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const action = KEYS[event.code];
      if (action) {
        if (!this.enabled) return;
        event.preventDefault();
        this.keys[action] = true;
        if (action !== "boost") this.trigger("manual");
        return;
      }

      if (event.repeat) return;
      if (event.code === "Escape") this.trigger("escape");
      if (!this.enabled) return;

      if (event.code === "Space" || event.code === "KeyH") {
        // Space on a focused button should still press the button
        if (event.code === "Space" && event.target.closest?.("button, a")) return;
        event.preventDefault();
        this.trigger("horn");
      } else if (event.code === "KeyR") this.trigger("reset");
      else if (event.code === "KeyM") this.trigger("mute");
      else if (event.code === "Enter" && !event.target.closest?.("button, a")) this.trigger("action");
    });

    window.addEventListener("keyup", (event) => {
      const action = KEYS[event.code];
      if (action) this.keys[action] = false;
    });

    // Releasing keys while the tab is in the background would leave them stuck
    window.addEventListener("blur", () => {
      for (const key in this.keys) this.keys[key] = false;
    });
  }

  setJoystick() {
    const element = document.querySelector(".js-joystick");
    const knob = document.querySelector(".js-joystick-knob");
    const boost = document.querySelector(".js-boost");
    if (!element) return;

    const move = (event) => {
      const rect = element.getBoundingClientRect();
      const radius = rect.width / 2;
      let x = (event.clientX - rect.left - radius) / radius;
      let y = (event.clientY - rect.top - radius) / radius;
      const length = Math.hypot(x, y);
      if (length > 1) {
        x /= length;
        y /= length;
      }
      this.joystick.x = x;
      this.joystick.y = y;
      knob.style.transform = `translate(${x * radius * 0.6}px, ${y * radius * 0.6}px)`;
    };

    const release = () => {
      this.joystick.active = false;
      this.joystick.x = 0;
      this.joystick.y = 0;
      knob.style.transform = "";
    };

    element.addEventListener("pointerdown", (event) => {
      if (!this.enabled) return;
      element.setPointerCapture(event.pointerId);
      this.joystick.active = true;
      this.trigger("manual");
      move(event);
    });
    element.addEventListener("pointermove", (event) => {
      if (this.joystick.active) move(event);
    });
    element.addEventListener("pointerup", release);
    element.addEventListener("pointercancel", release);

    if (boost) {
      const set = (value) => (event) => {
        event.preventDefault();
        this.keys.boost = value;
      };
      boost.addEventListener("pointerdown", set(true));
      boost.addEventListener("pointerup", set(false));
      boost.addEventListener("pointercancel", set(false));
      boost.addEventListener("pointerleave", set(false));
    }
  }

  update() {
    if (!this.enabled) {
      this.throttle = 0;
      this.steer = 0;
      this.boost = false;
      return;
    }

    const keys = this.keys;
    let throttle = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    let steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);

    if (this.joystick.active) {
      const dead = (v) => (Math.abs(v) < 0.15 ? 0 : v);
      throttle = clamp(dead(-this.joystick.y) * 1.3, -1, 1);
      steer = clamp(dead(this.joystick.x) * 1.3, -1, 1);
    }

    this.throttle = throttle;
    this.steer = steer;
    this.boost = keys.boost;
  }

  /** True while the player is actively steering. */
  get manual() {
    return this.throttle !== 0 || this.steer !== 0;
  }
}
