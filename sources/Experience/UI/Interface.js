import { sections, sectionById } from "../data/cv.js";
import { islands, islandById, islandRadius, WORLD_RADIUS } from "../World/layout.js";

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const WIDE = "(min-width: 761px)";

/**
 * Everything that is plain HTML: the welcome card, the chart (minimap + list
 * of ports), the logbook panel showing the CV, and the status pill.
 */
export default class Interface {
  constructor(experience) {
    this.experience = experience;
    this.section = null; // id of the section whose mooring ring the boat is in
    this.dismissed = null; // section the visitor closed the panel on
    this.visited = new Set();
    this.frame = 0;

    this.$ = {
      intro: document.querySelector(".js-intro"),
      progress: document.querySelector(".js-progress span"),
      start: document.querySelector(".js-start"),
      hud: document.querySelector(".js-hud"),
      chart: document.querySelector(".js-chart"),
      chartToggle: document.querySelector(".js-chart-toggle"),
      map: document.querySelector(".js-map"),
      ports: document.querySelector(".js-ports"),
      log: document.querySelector(".js-log"),
      status: document.querySelector(".js-status"),
      panel: document.querySelector(".js-panel"),
      panelBody: document.querySelector(".js-panel-body"),
      panelClose: document.querySelector(".js-panel-close"),
      keys: document.querySelector(".js-keys"),
      help: document.querySelector(".js-help"),
      sound: document.querySelector(".js-sound"),
    };

    this.setIntro();
    this.setPorts();
    this.setMap();
    this.setPanel();
    this.setTools();
  }

  get world() {
    return this.experience.world;
  }

  /**
   * Intro
   */
  setIntro() {
    this.experience.resources.on("progress", (group) => {
      this.$.progress.style.transform = `scaleX(${Math.max(0.05, group.loaded / group.toLoad)})`;
    });

    this.$.start.addEventListener("click", () => {
      this.experience.start();
      this.updateFraming();
      this.$.intro.classList.add("is-hidden");
      this.$.hud.classList.add("is-visible");
      this.$.start.blur();
      this.showKeys(true);
      // The hints fade on their own once the visitor has had time to read them
      this.keysTimer = setTimeout(() => this.showKeys(false), 14000);
    });
  }

  /** The world is built and the boat is in the water. */
  ready() {
    this.$.progress.style.transform = "scaleX(1)";
    this.$.start.disabled = false;
    this.$.start.textContent = "Set sail";
    this.$.start.focus({ preventScroll: true });
  }

  /**
   * Ports of call
   */
  setPorts() {
    this.portButtons = {};

    sections.forEach((section, index) => {
      const item = el("li");
      const button = el("button", "port");
      button.type = "button";
      button.append(el("span", "port__dot", String(index + 1)), el("span", "port__name", section.port));
      button.title = `Autopilot to ${section.port}`;
      button.addEventListener("click", () => {
        this.world.sailTo(section.id);
        this.$.chart.classList.remove("is-open");
        this.$.chartToggle.setAttribute("aria-expanded", "false");
        button.blur();
      });
      item.append(button);
      this.$.ports.append(item);
      this.portButtons[section.id] = button;
    });

    this.$.log.textContent = `0 / ${sections.length}`;

    // On small screens the list is a dropdown
    this.$.chartToggle.addEventListener("click", () => {
      const open = this.$.chart.classList.toggle("is-open");
      this.$.chartToggle.setAttribute("aria-expanded", String(open));
    });
  }

  refreshPorts() {
    const goal = this.world.navigator.active ? this.world.navigator.goalId : null;
    for (const [id, button] of Object.entries(this.portButtons)) {
      button.classList.toggle("is-visited", this.visited.has(id));
      button.classList.toggle("is-active", id === this.section);
      button.classList.toggle("is-goal", id === goal);
    }
    this.$.log.textContent = `${this.visited.size} / ${sections.length}`;
  }

  /**
   * Minimap
   */
  setMap() {
    const canvas = this.$.map;
    this.mapSize = 176;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvas.height = this.mapSize * ratio;
    this.mapContext = canvas.getContext("2d");
    this.mapContext.scale(ratio, ratio);
    this.mapScale = this.mapSize / ((WORLD_RADIUS + 8) * 2);

    canvas.addEventListener("click", (event) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * this.mapSize;
      const y = ((event.clientY - rect.top) / rect.height) * this.mapSize;
      const point = {
        x: (x - this.mapSize / 2) / this.mapScale,
        z: (y - this.mapSize / 2) / this.mapScale,
      };

      // Clicking on (or near) an island means "take me to its pier"
      let closest = null;
      for (const isl of islands) {
        const d = Math.hypot(point.x - isl.x, point.z - isl.z);
        if (d < isl.R + 14 && (!closest || d < closest.d)) closest = { id: isl.id, d };
      }

      if (closest) this.world.sailTo(closest.id);
      else if (this.world.navigator.isFree(point.x, point.z)) this.world.navigator.goTo(point);
    });
  }

  drawMap() {
    const context = this.mapContext;
    const size = this.mapSize;
    const scale = this.mapScale;
    const world = this.world;
    const toMap = (v) => size / 2 + v * scale;

    context.clearRect(0, 0, size, size);

    // Sea
    context.fillStyle = "#bfe6ea";
    context.fillRect(0, 0, size, size);
    context.fillStyle = "#8fd3de";
    context.beginPath();
    context.arc(size / 2, size / 2, WORLD_RADIUS * scale, 0, Math.PI * 2);
    context.fill();

    // Islands
    const goal = world.navigator.active ? world.navigator.goalId : null;
    islands.forEach((isl, index) => {
      context.beginPath();
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        // Small islands are drawn a little bigger so they stay clickable
        const r = Math.max(islandRadius(isl, a), 7);
        context.lineTo(toMap(isl.x + Math.cos(a) * r), toMap(isl.z + Math.sin(a) * r));
      }
      context.closePath();
      context.fillStyle = isl.id === this.section || isl.id === goal ? "#ffc93c" : this.visited.has(isl.id) ? "#1c88a8" : "#fdf8ec";
      context.fill();
      context.strokeStyle = "rgba(15, 46, 68, 0.55)";
      context.lineWidth = 1;
      context.stroke();

      context.fillStyle = this.visited.has(isl.id) && isl.id !== this.section && isl.id !== goal ? "#ffffff" : "#0f2e44";
      context.font = '800 9px "Avenir Next", "Segoe UI", system-ui, sans-serif';
      context.textAlign = "center";
      context.textBaseline = "middle";
      const number = sections.findIndex((s) => s.id === isl.id) + 1;
      context.fillText(String(number || index + 1), toMap(isl.x), toMap(isl.z) + 0.5);
    });

    // Planned route
    const navigator = world.navigator;
    if (navigator.active && world.boat) {
      context.setLineDash([3, 3]);
      context.strokeStyle = "#0f2e44";
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(toMap(world.boat.x), toMap(world.boat.z));
      for (let i = navigator.progress + 1; i < navigator.path.length; i++) {
        context.lineTo(toMap(navigator.path[i].x), toMap(navigator.path[i].z));
      }
      context.stroke();
      context.setLineDash([]);
    }

    // Boat
    if (world.boat) {
      context.save();
      context.translate(toMap(world.boat.x), toMap(world.boat.z));
      context.rotate(-world.boat.heading);
      context.fillStyle = "#ff6b4a";
      context.strokeStyle = "#ffffff";
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(7, 0);
      context.lineTo(-5, 4.5);
      context.lineTo(-2.5, 0);
      context.lineTo(-5, -4.5);
      context.closePath();
      context.stroke();
      context.fill();
      context.restore();
    }

    // Wind: an arrow pointing where it blows, longer in a gust
    const wind = world.wind;
    const reach = 4 + wind.strength * 5;
    context.save();
    context.translate(17, 17);
    context.fillStyle = "rgba(253, 248, 236, 0.85)";
    context.beginPath();
    context.arc(0, 0, 12.5, 0, Math.PI * 2);
    context.fill();
    context.rotate(Math.atan2(wind.z, wind.x));
    context.strokeStyle = context.fillStyle = "#0f2e44";
    context.lineWidth = 1.8;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(-reach, 0);
    context.lineTo(reach - 3, 0);
    context.stroke();
    context.beginPath();
    context.moveTo(reach, 0);
    context.lineTo(reach - 5, 3.6);
    context.lineTo(reach - 5, -3.6);
    context.closePath();
    context.fill();
    context.restore();
  }

  /**
   * Logbook panel
   */
  setPanel() {
    this.$.panelClose.addEventListener("click", () => this.closePanel());

    // Keep the camera shift in sync when the window crosses the breakpoint
    this.wide = window.matchMedia(WIDE);
    this.touch = window.matchMedia("(pointer: coarse)");
    window.addEventListener("resize", () => this.updateFraming());
  }

  /** Called by the world when the boat enters / leaves a mooring ring. */
  setSection(id) {
    this.section = id;
    this.dismissed = null;

    if (id) {
      const first = !this.visited.has(id);
      this.visited.add(id);
      if (first && this.visited.size === sections.length) {
        this.setStatus("Every port visited — <b>thanks for sailing by!</b>", 5000);
      }
      this.renderPanel(sectionById[id]);
      this.$.panel.classList.add("is-open");
      this.$.panelBody.scrollTop = 0;

      // The key hints would sit on top of the island
      clearTimeout(this.keysTimer);
      this.showKeys(false);
      if (!this.world.navigator.active) this.showLookHint();
    } else {
      this.$.panel.classList.remove("is-open");
    }

    this.$.hud.classList.toggle("has-panel", Boolean(id));
    this.updateFraming();
    this.refreshPorts();
  }

  closePanel() {
    if (!this.section) return;
    this.dismissed = this.section;
    this.$.panel.classList.remove("is-open");
    this.$.hud.classList.remove("has-panel");
    this.updateFraming();
  }

  get panelOpen() {
    return Boolean(this.section) && this.dismissed !== this.section;
  }

  /**
   * Tell the camera what the interface covers, so it can centre the view in
   * what is left — and frame the island while its panel is open.
   */
  updateFraming() {
    const camera = this.experience.camera;
    const open = this.panelOpen;
    const wide = this.wide.matches;
    const chart = this.$.chart.getBoundingClientRect();
    const panel = this.$.panel;

    // The island stays framed when the panel is closed: there is just more room for it
    camera.setFocus(this.section ? islandById[this.section] : null);
    camera.setInsets({
      left: wide && this.experience.started ? chart.right : 0,
      right: wide && open ? panel.offsetWidth + 20 : 0,
      top: !wide && open ? panel.offsetTop + panel.offsetHeight : 0,
      // The joystick; with the sheet open there is no room left to keep clear of it
      bottom: this.touch.matches && (wide || !open) ? 150 : 0,
    });
  }

  /** Enter key: follow the main link of the current section. */
  primaryAction() {
    if (!this.panelOpen) return;
    const links = sectionById[this.section].links;
    const link = links?.find((l) => l.primary) ?? links?.[0];
    if (link) window.open(link.href, "_blank", "noopener");
  }

  renderPanel(section) {
    const body = this.$.panelBody;
    body.replaceChildren();

    body.append(el("p", "panel__kicker", section.kicker), el("h2", "panel__title", section.title));
    if (section.lead) body.append(el("p", "panel__lead", section.lead));
    for (const text of section.paragraphs ?? []) body.append(el("p", "panel__text", text));

    for (const entry of section.entries ?? []) {
      const block = el("section", "entry");
      const head = el("div", "entry__head");
      head.append(el("h3", "entry__role", entry.role));
      if (entry.period) head.append(el("span", "entry__period", entry.period));
      block.append(head);
      if (entry.place) block.append(el("p", "entry__place", entry.place));
      for (const text of entry.paragraphs ?? []) block.append(el("p", null, text));
      if (entry.bullets) {
        const list = el("ul");
        for (const text of entry.bullets) list.append(el("li", null, text));
        block.append(list);
      }
      body.append(block);
    }

    for (const group of section.tagGroups ?? []) {
      const block = el("section", "entry");
      block.append(el("h3", "entry__role", group.label));
      const tags = el("div", "tags");
      for (const tag of group.tags) tags.append(el("span", "tag", tag));
      block.append(tags);
      body.append(block);
    }

    if (section.links) {
      const links = el("div", "links");
      section.links.forEach((link) => {
        const anchor = el("a", `link${link.primary ? " is-primary" : ""}`, link.label);
        anchor.href = link.href;
        if (!link.href.startsWith("mailto:")) {
          anchor.target = "_blank";
          anchor.rel = "noopener";
        }
        if (link.primary && this.wide.matches) anchor.append(el("kbd", null, "Enter"));
        links.append(anchor);
      });
      body.append(links);
    }
  }

  /**
   * Status pill
   */
  setStatus(html, duration = 0) {
    clearTimeout(this.statusTimer);
    this.$.status.innerHTML = html;
    this.$.status.classList.add("is-visible");
    if (duration) this.statusTimer = setTimeout(() => this.clearStatus(), duration);
  }

  clearStatus() {
    clearTimeout(this.statusTimer);
    this.$.status.classList.remove("is-visible");
  }

  /** Once, at the first island: the view can be turned. */
  showLookHint(delay = 0) {
    if (this.lookHintShown) return;
    this.lookHintShown = true;
    const hint = this.touch.matches
      ? "<b>Drag</b> to look around · <b>pinch</b> to zoom"
      : "<b>Drag</b> to look around · <b>scroll</b> to zoom";
    setTimeout(() => this.setStatus(hint, 6000), delay);
  }

  onAutopilot(event, goalId) {
    const port = goalId ? sectionById[goalId].port : "that spot";

    if (event === "start") this.setStatus(`Autopilot → <b>${port}</b> · steer to take the helm`);
    else if (event === "arrived") {
      this.setStatus(goalId ? `Moored at <b>${port}</b>` : "Arrived", 2200);
      if (goalId) this.showLookHint(2400);
    }
    else if (event === "manual") this.setStatus("You have the helm", 1600);
    else this.clearStatus();

    this.refreshPorts();
  }

  /**
   * Sound + help buttons
   */
  setTools() {
    const sounds = () => this.world.sounds;

    this.$.sound.addEventListener("click", () => {
      this.toggleSound();
      this.$.sound.blur();
    });
    // The world is created after the interface: read the saved preference later
    queueMicrotask(() => this.$.sound.setAttribute("aria-pressed", String(!sounds().muted)));

    this.$.help.addEventListener("click", () => {
      clearTimeout(this.keysTimer);
      this.showKeys(!this.$.keys.classList.contains("is-visible"));
      this.$.help.blur();
    });
  }

  toggleSound() {
    const sounds = this.world.sounds;
    sounds.setMuted(!sounds.muted);
    this.$.sound.setAttribute("aria-pressed", String(!sounds.muted));
  }

  showKeys(visible) {
    this.$.keys.classList.toggle("is-visible", visible);
    this.$.help.setAttribute("aria-pressed", String(visible));
  }

  update() {
    // The minimap does not need 60 fps
    if (this.frame++ % 3 === 0 && this.experience.started) this.drawMap();
  }
}
