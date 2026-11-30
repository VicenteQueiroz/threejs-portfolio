import Waves from "./Waves.js";
import Environment from "./Environment.js";
import Sea from "./Sea.js";
import Islands from "./Islands.js";
import Scenery from "./Scenery.js";
import Physics from "./Physics.js";
import Controls from "./Controls.js";
import Floaters from "./Floaters.js";
import Navigator from "./Navigator.js";
import Boat from "./Boat.js";
import Wake from "./Wake.js";
import Sounds from "./Sounds.js";
import { islands, islandById } from "./layout.js";

/**
 * The archipelago. Scenery is procedural and built straight away; the boat
 * joins once its model has loaded.
 */
export default class World {
  constructor(experience) {
    this.experience = experience;
    this.scene = experience.scene;
    this.resources = experience.resources;
    this.ui = experience.ui;

    this.activeZone = null;
    this.zoneTimer = 0;

    this.waves = new Waves();
    this.environment = new Environment(this);
    this.controls = new Controls();
    this.physics = new Physics(this);
    this.sea = new Sea(this);
    this.islands = new Islands(this);
    this.scenery = new Scenery(this);
    this.floaters = new Floaters(this);
    this.navigator = new Navigator(this);
    this.wake = new Wake(this);
    this.sounds = new Sounds(this);

    this.physics.onImpact = (strength, x, z) => {
      this.wake.splash(x, z, strength);
      this.sounds.bump(strength);
    };

    this.setControls();

    this.resources.on("groupEnd", (group) => {
      if (group.name === "base") {
        this.boat = new Boat(this);
        this.experience.camera.follow(this.boat);
        this.ui.ready();
      }
    });
  }

  setControls() {
    const controls = this.controls;

    // Grabbing the helm switches the autopilot off
    controls.on("manual", () => this.navigator.cancel("manual"));
    controls.on("horn", () => this.sounds.horn());
    controls.on("mute", () => this.ui.toggleSound());
    controls.on("reset", () => {
      this.navigator.cancel();
      this.boat?.reset();
    });
    controls.on("action", () => this.ui.primaryAction());
    controls.on("escape", () => {
      if (this.navigator.active) this.navigator.cancel();
      else this.ui.closePanel();
    });

    this.navigator.onChange = (event, goalId) => this.ui.onAutopilot(event, goalId);
  }

  /** Called by the UI when "Set sail" is pressed. */
  start() {
    this.controls.enabled = true;
    this.sounds.start();
  }

  /** Autopilot to a port (by section id). */
  sailTo(id) {
    const isl = islandById[id];
    if (!isl || !this.boat) return;
    this.navigator.goTo(isl.goal, id);
  }

  /** Which mooring ring is the boat in? (with a little hysteresis) */
  updateZones(dt) {
    const boat = this.boat;
    let inside = null;

    for (const isl of islands) {
      const margin = isl.id === this.activeZone ? 2 : 0;
      if (Math.hypot(boat.x - isl.zone.x, boat.z - isl.zone.z) < isl.zone.r + margin) {
        inside = isl.id;
        break;
      }
    }

    if (inside === this.activeZone) {
      this.zoneTimer = 0;
      return;
    }

    // Don't pop the panel open when just speeding through a ring
    this.zoneTimer += dt;
    if (inside === null || this.zoneTimer > 0.35) {
      this.activeZone = inside;
      this.zoneTimer = 0;
      this.ui.setSection(inside);
      if (inside) this.sounds.chime();
    }
  }

  update(dt) {
    this.waves.update(dt);
    this.controls.update();
    this.physics.update(dt);

    if (this.boat) {
      this.navigator.update(dt);
      this.boat.update(dt);
      this.updateZones(dt);
    }

    this.floaters.update(dt);
    this.islands.update(dt);
    this.scenery.update(dt);
    this.wake.update(dt);
    this.sounds.update(dt);
  }

  /** Runs after the camera has moved. */
  lateUpdate(dt) {
    this.environment.update();
    this.sea.update(dt);
  }
}
