import * as THREE from "three";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import fontData from "three/examples/fonts/helvetiker_bold.typeface.json";
import LowPoly from "./LowPoly.js";
import { makeLabel, makeCrateTexture } from "./Labels.js";
import { islands, islandById, START, TITLE_GATE } from "./layout.js";
import { profile, skillCrates } from "../data/cv.js";
import { mulberry32 } from "../Utils/math.js";

const NAME_Z = 8;

const COLORS = {
  letter: "#fff9ec",
  float: "#ff6b4a",
  red: "#e5484d",
  green: "#2f9e6b",
  white: "#fdf8ec",
  wood: "#b98450",
  woodDark: "#8a5a3c",
  barrel: "#f08a3c",
  duck: "#ffd23f",
};

/**
 * Everything that bobs on the water and can be shoved around: the name,
 * channel buoys, the skill crates, barrels… Each one is a circle in
 * Physics.js, softly moored to where it started so the scene tidies itself.
 */
export default class Floaters {
  constructor(world) {
    this.world = world;
    this.scene = world.scene;
    this.waves = world.waves;
    this.physics = world.physics;
    this.items = [];
    this.random = mulberry32(0.42);

    this.setName();
    this.setTitleGate();
    this.setBuoys();
    this.setSkillCrates();
    this.setToys();
    this.setSailboats();
  }

  /** Register a floating object. `draft` is how deep it sits in the water. */
  add(object, { x, z, r, mass = 0.3, draft = 0, mooring = 0.4, yaw = 0, sway = 1 }) {
    object.rotation.order = "YXZ";
    this.scene.add(object);

    const body = this.physics.add({ x, z, r, mass, yaw, mooring });
    const item = { object, body, draft, sway, phase: this.random() * 10 };
    this.items.push(item);
    return item;
  }

  /**
   * "VICENTE QUEIROZ" in floating letters, just beyond the title gate
   */
  setName() {
    const font = new FontLoader().parse(fontData);
    const material = new THREE.MeshLambertMaterial({ color: COLORS.letter, flatShading: true });
    const floatMaterial = new THREE.MeshLambertMaterial({ color: COLORS.float, flatShading: true });
    const floatGeometry = new THREE.CylinderGeometry(0.62, 0.72, 0.34, 8);

    const size = 1.8;
    const gap = 0.42;
    const space = size * 0.55; // between two words on the same row

    // One row on a wide screen, one word per row on a tall one
    const name = profile.name.toUpperCase();
    const rows = window.innerWidth < window.innerHeight ? name.split(" ") : [name];

    rows.forEach((row, rowIndex) => {
      const letters = [...row].map((char) => {
        if (char === " ") return { width: space - gap };

        const geometry = new TextGeometry(char, {
          font,
          size,
          depth: 0.7,
          curveSegments: 3,
          bevelEnabled: true,
          bevelThickness: 0.07,
          bevelSize: 0.05,
          bevelSegments: 1,
        });
        geometry.computeBoundingBox();
        const box = geometry.boundingBox;
        const width = box.max.x - box.min.x;
        geometry.translate(-(box.min.x + width / 2), -box.min.y, -0.35);
        return { geometry, width };
      });

      const total = letters.reduce((sum, l) => sum + l.width, 0) + gap * (letters.length - 1);
      let cursor = -total / 2;

      for (const letter of letters) {
        if (letter.geometry) {
          const group = new THREE.Group();

          const mesh = new THREE.Mesh(letter.geometry, material);
          mesh.rotation.x = -0.5; // lean back towards the camera
          mesh.position.y = 0.1;
          mesh.castShadow = true;
          group.add(mesh);

          const float = new THREE.Mesh(floatGeometry, floatMaterial);
          float.scale.set(Math.max(1, letter.width / 1.5), 1, 1);
          group.add(float);

          this.add(group, {
            x: cursor + letter.width / 2,
            z: NAME_Z - (rows.length - 1 - rowIndex) * 4.2,
            r: Math.max(0.8, letter.width / 2 + 0.05),
            mass: 0.35,
            draft: 0.02,
            mooring: 0.5,
            sway: 0.6,
          });
        }

        cursor += letter.width + gap;
      }
    });
  }

  /**
   * Job title on a banner between two pylons. The pylons are static colliders
   * (see layout.js); the boat sails underneath the banner.
   */
  setTitleGate() {
    const { x, z, halfWidth } = TITLE_GATE;
    const group = new THREE.Group();
    const top = 3.3;

    const lp = new LowPoly();
    for (const side of [-1, 1]) {
      const px = side * halfWidth;
      lp.cyl(0.62, 0.5, 0.5, 8, COLORS.float, px, -0.25, 0);
      for (let i = 0; i < 5; i++) {
        lp.cyl(0.26, 0.26, (top + 0.4) / 5, 8, i % 2 ? COLORS.white : COLORS.red, px, 0.2 + (i * (top + 0.4)) / 5, 0);
      }
      lp.ball(0.24, "#fff3b0", px, top + 0.8, 0);
    }
    lp.box(halfWidth * 2, 0.12, 0.12, COLORS.woodDark, 0, top, 0);
    group.add(lp.build());

    const label = makeLabel(profile.role.toUpperCase(), 1.0, { color: "#fdf8ec", background: "#0f2e44", border: "#ffc93c" });
    const board = new THREE.Group();
    board.position.set(0, top - 0.05, 0.08);
    board.rotation.x = -0.5; // lean back towards the camera
    label.position.y = -0.62;
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(label.userData.width + 0.25, 1.25, 0.1),
      new THREE.MeshLambertMaterial({ color: COLORS.woodDark, flatShading: true })
    );
    back.position.set(0, -0.62, -0.06);
    back.castShadow = true;
    board.add(back, label);
    group.add(board);

    group.position.set(x, 0, z);
    this.scene.add(group);
  }

  /**
   * Channel markers: a red/green pair on the way to each port
   */
  setBuoys() {
    const buoy = (color) => {
      const lp = new LowPoly();
      lp.cyl(0.55, 0.42, 0.5, 8, color, 0, -0.2, 0);
      lp.cyl(0.3, 0.5, 0.75, 6, COLORS.white, 0, 0.3, 0);
      lp.cyl(0.14, 0.26, 0.5, 6, color, 0, 1.05, 0);
      lp.ball(0.16, "#fff3b0", 0, 1.65, 0);
      return lp.build();
    };

    for (const isl of islands) {
      const dx = isl.goal.x - START.x;
      const dz = isl.goal.z - START.z;
      const length = Math.hypot(dx, dz);
      const nx = -dz / length;
      const nz = dx / length;

      for (const along of length > 90 ? [0.4, 0.7] : [0.55]) {
        const cx = START.x + dx * along;
        const cz = START.z + dz * along;
        this.add(buoy(COLORS.red), { x: cx + nx * 4.5, z: cz + nz * 4.5, r: 0.55, mass: 0.5, mooring: 2.5 });
        this.add(buoy(COLORS.green), { x: cx - nx * 4.5, z: cz - nz * 4.5, r: 0.55, mass: 0.5, mooring: 2.5 });
      }
    }
  }

  /**
   * The tech stack, as crates drifting around the Skills Reef
   */
  setSkillCrates() {
    const reef = islandById.skills;
    const wood = new THREE.MeshLambertMaterial({ color: COLORS.wood, flatShading: true });
    const geometry = new THREE.BoxGeometry(2.2, 1.3, 2.2);

    skillCrates.forEach((skill, index) => {
      const label = makeCrateTexture(skill);
      const labelled = new THREE.MeshLambertMaterial({ map: label });

      // Box faces: +x, -x, +y, -y, +z, -z — label the top and the camera side
      const crate = new THREE.Mesh(geometry, [wood, wood, labelled, wood, labelled, wood]);
      crate.castShadow = true;
      const group = new THREE.Group();
      group.add(crate);

      // Two rings around the reef
      const ring = index % 2;
      const angle = (index / skillCrates.length) * Math.PI * 2 + 0.3;
      const radius = ring ? 11.6 : 7.6;
      this.add(group, {
        x: reef.x + Math.cos(angle) * radius,
        z: reef.z + Math.sin(angle) * radius,
        r: 1.3,
        mass: 0.4,
        draft: 0.24,
        mooring: 0.25,
        yaw: (this.random() - 0.5) * 0.5,
      });
    });
  }

  /**
   * A few things near the start to learn that everything can be bumped
   */
  setToys() {
    const barrel = () => {
      const lp = new LowPoly();
      lp.cyl(0.5, 0.5, 1.1, 8, COLORS.barrel, 0, -0.45, 0);
      lp.cyl(0.53, 0.53, 0.12, 8, "#3a4750", 0, -0.2, 0);
      lp.cyl(0.53, 0.53, 0.12, 8, "#3a4750", 0, 0.3, 0);
      return lp.build();
    };

    const duck = () => {
      const lp = new LowPoly();
      lp.ball(0.55, COLORS.duck, 0, 0.15, 0, { sy: 0.75, sx: 1.25 });
      lp.ball(0.34, COLORS.duck, 0.45, 0.72, 0);
      lp.cone(0.14, 0.34, 4, "#f08a3c", 0.74, 0.62, 0, { rz: -Math.PI / 2 });
      lp.cone(0.3, 0.4, 4, COLORS.duck, -0.65, 0.2, 0, { rz: 0.9 });
      lp.ball(0.06, "#1d1d1d", 0.6, 0.82, 0.24);
      lp.ball(0.06, "#1d1d1d", 0.6, 0.82, -0.24);
      return lp.build();
    };

    const spots = [
      [-13, 12],
      [-15.5, 15],
      [12.5, 13.5],
      [15, 10.5],
      [14.5, 16.5],
    ];
    for (const [x, z] of spots) {
      this.add(barrel(), { x, z, r: 0.55, mass: 0.3, draft: 0.05, mooring: 0.3 });
    }

    this.add(duck(), { x: -11, z: 17.5, r: 0.7, mass: 0.15, draft: 0, mooring: 0.2, yaw: 0.6 });
    this.add(duck(), { x: 30, z: 52, r: 0.7, mass: 0.15, draft: 0, mooring: 0.2, yaw: -2 });
  }

  /**
   * Dinghies at anchor near the islands. They can be nudged like everything else.
   */
  setSailboats() {
    const sailboat = (sail) => {
      const lp = new LowPoly();
      lp.ball(1, COLORS.white, 0, 0.12, 0, { detail: 1, sx: 1.55, sy: 0.42, sz: 0.62 });
      lp.box(2.5, 0.1, 1.06, sail, 0, 0.2, 0);
      lp.box(2.2, 0.08, 0.9, COLORS.wood, 0, 0.3, 0);
      lp.box(0.7, 0.3, 0.6, COLORS.white, -0.2, 0.36, 0);
      // Mast, mainsail and jib
      lp.cyl(0.05, 0.06, 3.6, 5, COLORS.woodDark, 0.25, 0.3, 0);
      lp.cone(1.0, 2.9, 4, COLORS.white, -0.5, 0.8, 0, { sz: 0.1, ry: 0.22 });
      lp.cone(0.6, 2.1, 4, sail, 0.86, 0.6, 0, { sz: 0.1, ry: 0.22 });
      lp.box(0.4, 0.22, 0.03, sail, 0.04, 3.7, 0);
      return lp.build();
    };

    const spots = [
      [-19, -38, "#ff6b4a", 0.5],
      [110, 42, "#ffc93c", 2.4],
      [-68, 50, "#39d0d8", -0.8],
    ];
    for (const [x, z, sail, yaw] of spots) {
      const item = this.add(sailboat(sail), { x, z, r: 1.4, mass: 0.8, draft: 0.05, mooring: 0.6, yaw, sway: 1.4 });
      item.heels = true;
    }
  }

  update(dt) {
    const waves = this.waves;
    const time = waves.time;

    for (const item of this.items) {
      const { object, body } = item;
      const h = waves.height(body.x, body.z);

      // Lean with the slope of the water, wobble after being hit
      const slopeX = waves.height(body.x + 0.8, body.z) - h;
      const slopeZ = waves.height(body.x, body.z + 0.8) - h;
      const wobble = body.hit * 0.35;

      object.position.set(body.x, h - item.draft, body.z);
      object.rotation.y = body.yaw;
      object.rotation.z = (slopeX * 0.9 + Math.sin(time * 6 + item.phase) * wobble) * item.sway;
      object.rotation.x = (-slopeZ * 0.9 + Math.cos(time * 5 + item.phase) * wobble) * item.sway;

      // Anything with a sail leans away from the wind
      if (item.heels) {
        const wind = this.world.wind;
        const across = wind.x * Math.sin(body.yaw) + wind.z * Math.cos(body.yaw);
        object.rotation.x += across * wind.strength * 0.2;
      }
    }
  }
}
