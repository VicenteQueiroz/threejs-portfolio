import * as THREE from "three";
import LowPoly from "./LowPoly.js";
import { makeLabel, makeSign } from "./Labels.js";
import { islands } from "./layout.js";
import { buildTerrain, groundPoint } from "./Terrain.js";
import {
  acacia,
  bench,
  boulder,
  bush,
  cottage,
  crate,
  cypress,
  fence,
  flowers,
  lampPost,
  lighthouse,
  palletStack,
  palm,
  parasol,
  pine,
  rockPile,
  rowboat,
  townhouse,
  towel,
  trafficCone,
  tram,
  tree,
  tuft,
} from "./Props.js";
import { amr, beachRover, forklift, robotArm, roundedTrack, sprayer, tugger } from "./Robots.js";
import { C } from "./palette.js";
import { mulberry32 } from "../Utils/math.js";

/**
 * Wooden pier, from the top of the beach out to the mooring.
 * Drawn in island coordinates (not scaled like what stands on the plateau).
 */
const pier = (lp, isl) => {
  const to = isl.pierTo;
  const green = isl.style === "green";
  const from = green ? isl.shore * (isl.flat + 0.05) + 0.15 : isl.pierFrom;
  const deck = 0.55;

  // Local +X runs along the pier
  lp.push(0, 0, 0, -isl.pier);

  for (let x = from, i = 0; x < to; x += 0.5, i++) {
    lp.box(0.44, 0.13, 1.9, i % 2 ? C.wood : C.woodLight, x + 0.25, deck, 0);
  }
  for (const side of [-1, 1]) {
    lp.box(to - from, 0.12, 0.14, C.woodDark, (from + to) / 2, deck - 0.12, side * 0.74);
    for (let x = isl.shore - 1; x < to - 1; x += 2.2) {
      lp.cyl(0.13, 0.13, 2.5, 6, C.woodDark, x, -1.7, side * 0.92);
    }
    // Mooring posts at the head of the pier
    lp.cyl(0.18, 0.18, 3.1, 6, C.woodDark, to - 0.25, -1.7, side * 0.92);
    lp.cyl(0.22, 0.22, 0.14, 6, C.white, to - 0.25, 1.4, side * 0.92);
  }

  // Life ring, a lantern and a coil of rope
  lp.ring(0.3, 0.09, C.red, to - 0.25, 1.05, 1.08, { rx: Math.PI / 2, segments: 8 });
  lp.cyl(0.04, 0.04, 1.5, 5, C.dark, to - 2.6, deck, -0.86);
  lp.cyl(0.12, 0.09, 0.22, 6, C.lamp, to - 2.6, deck + 1.5, -0.86);
  lp.cone(0.16, 0.12, 6, C.dark, to - 2.6, deck + 1.72, -0.86);
  lp.ring(0.22, 0.07, C.cream, to - 1.5, deck + 0.2, 0.5, { segments: 8 });

  // Steps up the bank
  if (green) {
    lp.box(0.7, 0.2, 1.7, C.woodDark, from - 0.3, deck + 0.05, 0);
    lp.box(0.7, 0.2, 1.7, C.wood, from - 0.85, deck + 0.22, 0);
  }

  lp.pop();
};

/**
 * Islands
 *
 * Each island is its terrain, a pier, and a "stage": a group sitting on the
 * plateau and scaled by `isl.scale`. Everything built on the stage is in
 * content units with the ground at y = 0. Things on the beach or on rocky
 * slopes are drawn in island coordinates instead (`raw`).
 */
export default class Islands {
  constructor(world) {
    this.world = world;
    this.scene = world.scene;
    this.animations = []; // (time, dt) => {}

    const builders = {
      about: this.buildLisbon,
      movai: this.buildMovai,
      antoniq: this.buildAntoniq,
      education: this.buildTaipei,
      skills: this.buildSkillsReef,
      beyond: this.buildBeyond,
      contact: this.buildLighthouse,
    };

    for (const isl of islands) {
      const group = new THREE.Group();
      group.position.set(isl.x, 0, isl.z);
      group.add(buildTerrain(isl));

      const stage = new THREE.Group();
      stage.position.y = isl.height;
      stage.scale.setScalar(isl.scale);
      group.add(stage);

      const lp = new LowPoly();
      const raw = new LowPoly();
      if (isl.pierDir) pier(raw, isl);

      // Builders return the spots (in content units) the ground cover must avoid
      const clear = builders[isl.id].call(this, isl, stage, lp, raw) ?? [];
      this.scatter(isl, raw, clear);

      stage.add(lp.build());
      group.add(raw.build());
      this.scene.add(group);
    }

    this.setSeagulls();
  }

  sign(isl, stage, x, z, height = 1.2) {
    const sign = makeSign(isl.label, { height });
    sign.position.set(x, -0.1, z);
    stage.add(sign);
  }

  /**
   * Grass tufts, flowers, bushes and pebbles on the plateau; rocks and
   * driftwood on the beach.
   */
  scatter(isl, raw, clear) {
    const random = mulberry32(isl.seed * 7.3 + 0.5);
    const S = isl.scale;
    const H = isl.height;
    const green = isl.style === "green";
    const blocked = (x, z) => clear.some(([cx, cz, r]) => Math.hypot(x - cx * S, z - cz * S) < r * S);

    const count = Math.round(isl.R * isl.R * (green ? 0.3 : 0.12));
    for (let i = 0; i < count; i++) {
      const a = random() * Math.PI * 2;
      const t = Math.sqrt(random()) * (isl.flat - 0.03);
      const { x, z } = groundPoint(isl, a, t);
      const kind = random();
      const size = 0.8 + random() * 0.6;
      if (blocked(x, z)) continue;

      if (!green) {
        if (kind < 0.6) tuft(raw, x, H, z, size);
        else boulder(raw, x, H - 0.1, z, 0.3 + random() * 0.25, C.rock[i % 3]);
      } else if (kind < 0.5) tuft(raw, x, H, z, size * 1.2);
      else if (kind < 0.76) flowers(raw, x, H, z, Math.floor(random() * 5));
      else if (kind < 0.9) bush(raw, x, H - 0.05, z, size * 0.9, random() < 0.5 ? C.leaf : C.leafLight);
      else boulder(raw, x, H - 0.1, z, 0.28 + random() * 0.25, C.rock[i % 3]);
    }

    if (!green) return;

    // Beach: keep the pier's landing clear
    const beach = Math.round(isl.R * 0.9);
    for (let i = 0; i < beach; i++) {
      const a = random() * Math.PI * 2;
      const t = 0.86 + random() * 0.1;
      const kind = random();
      const away = Math.abs(Math.atan2(Math.sin(a - isl.pier), Math.cos(a - isl.pier)));
      if (away < 0.35) continue;

      const { x, y, z } = groundPoint(isl, a, t);
      if (kind < 0.4) rockPile(raw, x, y - 0.05, z, 0.5 + random() * 0.5);
      else if (kind < 0.6) raw.cyl(0.09, 0.12, 1.3 + random(), 5, C.woodLight, x, y + 0.1, z, { ry: random() * 6, rz: Math.PI / 2 - 0.08 });
      else if (kind < 0.8) raw.cone(0.16, 0.05, 5, ["#ff8fab", "#ff6b4a", "#fdf8ec"][i % 3], x, y, z, { ry: random() * 6 });
      else tuft(raw, x, y + 0.02, z, 1.1);
    }
  }

  /**
   * Home Port — Lisbon: pastel townhouses, a cobbled square and a yellow tram
   */
  buildLisbon(isl, stage, lp, raw) {
    // Cobbled square with a ring of darker paving
    lp.cyl(4.3, 4.3, 0.08, 14, C.plaza, 0, -0.03, 0.9);
    lp.cyl(3.3, 3.3, 0.09, 14, C.plazaDark, 0, -0.03, 0.9);
    lp.cyl(2.9, 2.9, 0.1, 14, C.plaza, 0, -0.03, 0.9);

    // Tram on its rails
    lp.push(0, 0.07, 0.6, 0.06);
    for (const z of [-0.32, 0.32]) lp.box(8.6, 0.05, 0.07, C.steel, 0, 0, z);
    for (let x = -4; x <= 4.01; x += 0.8) lp.box(0.14, 0.03, 0.9, C.woodDark, x, 0, 0);
    tram(lp, 0.5, 0.04, 0);
    lp.pop();

    // The street: four townhouses along the north side
    townhouse(lp, -4.5, 0, -2.7, 0.32, { wall: C.pink, h: 2.4 });
    townhouse(lp, -1.75, 0, -4.4, 0.1, { wall: "#fff1c9", h: 3.3, floors: 3 });
    townhouse(lp, 1.25, 0, -4.4, -0.08, { wall: C.white, h: 2.6, tiles: "#6aa6d6" });
    townhouse(lp, 4.25, 0, -2.9, -0.3, { wall: "#ffd9a0", h: 3.0, w: 1.9 });

    // Jacarandas in bloom
    tree(lp, -5.7, 0, 1.0, { colors: C.jacaranda, s: 1.1 });
    tree(lp, 5.7, 0, 1.4, { colors: C.jacaranda, ry: 2 });
    palm(lp, 4.6, 0, 3.9, { ry: 0.4, h: 3.3 });
    cypress(lp, -0.2, 0, -6.3, 1.1);
    cypress(lp, -6.4, 0, -1.0);
    cypress(lp, 6.3, 0, -0.9, 1.1);

    lampPost(lp, -2.9, 0, 3.4);
    lampPost(lp, 2.4, 0, 3.6, Math.PI);
    bench(lp, 1.0, 0.02, 3.9);
    // Flower boxes by the doors
    for (const [x, z] of [[-3.2, -1.6], [-0.4, -3.1], [2.6, -3.1]]) {
      lp.box(0.7, 0.24, 0.3, C.roofDark, x, 0, z);
      for (const dx of [-0.2, 0, 0.2]) lp.ball(0.12, dx ? "#ff8fab" : "#ffffff", x + dx, 0.32, z);
    }

    // On the beach: a fishing boat pulled ashore and a spot in the shade
    const boat = groundPoint(isl, 2.75, 0.9);
    rowboat(raw, boat.x, boat.y - 0.05, boat.z, 0.5);
    const shade = groundPoint(isl, -0.15, 0.9);
    parasol(raw, shade.x, shade.y, shade.z, C.red);
    towel(raw, shade.x + 0.9, shade.y + 0.03, shade.z + 0.5, 0.4, C.blueLight);

    this.sign(isl, stage, -1.6, 5.7, 1.3);

    return [
      [0, 0.9, 4.6],
      [-3.4, -3.6, 2.6],
      [-0.2, -4.4, 2.4],
      [3.3, -3.6, 2.6],
      [-1.6, 5.7, 2.2],
    ];
  }

  /**
   * MOV.AI — a warehouse and a mixed fleet doing its rounds
   */
  buildMovai(isl, stage, lp) {
    const floor = 0.06;

    // Yard
    lp.box(14.4, 0.1, 8.0, C.concrete, 0, -0.04, 1.3);
    lp.box(14.7, 0.07, 8.3, C.concreteDark, 0, -0.04, 1.3);

    // Warehouse
    lp.push(-1.3, -0.05, -5.0);
    lp.box(8.9, 0.2, 4.5, C.concreteDark, 0, 0, 0);
    lp.box(8.6, 3.0, 4.2, "#eef1f4", 0, 0.1, 0);
    lp.box(8.64, 0.42, 4.24, C.orange, 0, 2.3, 0);
    lp.box(9.0, 0.28, 4.6, C.navy, 0, 3.1, 0);
    for (const x of [-2.7, 0, 2.7]) lp.box(1.3, 0.14, 1.7, C.glass, x, 3.36, -0.3);
    lp.box(0.9, 0.5, 0.9, C.steelLight, 3.5, 3.36, 1.3);
    lp.cyl(0.22, 0.22, 0.1, 8, C.dark, 3.5, 3.86, 1.3);
    // Dock doors: one shut, one rolled up
    lp.box(2.3, 2.1, 0.1, C.steel, -2.9, 0.1, 2.1);
    for (const y of [0.55, 1.05, 1.55]) lp.box(2.3, 0.05, 0.13, C.dark, -2.9, y, 2.1);
    lp.box(2.3, 2.1, 0.1, C.black, -0.3, 0.1, 2.1);
    lp.box(2.3, 0.6, 0.14, C.steel, -0.3, 1.6, 2.1);
    for (const x of [-4.15, -1.6, 0.95]) lp.box(0.16, 2.2, 0.16, C.yellow, x, 0.1, 2.14);
    // Office door and window
    lp.box(0.8, 1.6, 0.1, C.navy, 2.2, 0.1, 2.1);
    lp.box(1.1, 0.7, 0.08, C.glassDark, 3.5, 1.1, 2.1);
    lp.box(0.08, 0.7, 1.2, C.glassDark, 4.3, 1.1, 0.4);
    lp.pop();

    // Name board on the roof
    const board = new THREE.Group();
    board.position.set(-1.3, 3.33, -3.0);
    board.rotation.x = -0.3;
    const name = makeLabel("MOV.AI", 0.95, { color: "#fdf8ec", background: C.navy, border: C.orange });
    name.position.set(0, 0.6, 0.06);
    board.add(name);
    board.add(
      new LowPoly()
        .box(name.userData.width + 0.2, 1.15, 0.1, C.dark, 0, 0.03, 0)
        .box(0.1, 0.5, 0.1, C.dark, -1.2, -0.3, -0.1)
        .box(0.1, 0.5, 0.1, C.dark, 1.2, -0.3, -0.1)
        .build()
    );
    stage.add(board);

    // Racks
    for (const z of [-5.8, -3.6]) {
      lp.push(5.6, floor - 0.06, z);
      for (const [px, pz] of [[-1.2, -0.42], [1.2, -0.42], [-1.2, 0.42], [1.2, 0.42]]) {
        lp.box(0.1, 2.7, 0.1, C.orange, px, 0, pz);
      }
      for (const y of [0.8, 1.7]) {
        lp.box(2.5, 0.08, 0.96, C.blue, 0, y, 0);
        lp.box(0.74, 0.52, 0.64, C.cardboard, -0.66, y + 0.08, 0);
        lp.box(0.62, 0.42, 0.62, C.cardboardDark, 0.5, y + 0.08, 0);
      }
      lp.box(2.5, 0.08, 0.96, C.blue, 0, 2.6, 0);
      lp.pop();
    }

    // The loop the fleet drives on
    const track = roundedTrack(0, 1.4, 11.6, 5.2, 1.5);
    for (let s = 0; s < track.length; s += 1.1) {
      const [x, z] = track.point(s);
      const [ax, az] = track.point(s + 0.3);
      lp.box(0.55, 0.03, 0.12, C.yellow, x, floor, z, { ry: Math.atan2(-(az - z), ax - x) });
    }

    // Staging area in the middle
    lp.box(6.6, 0.02, 2.6, C.concreteDark, 0.1, floor, 1.5);
    palletStack(lp, -2.5, floor, 1.8, 0.2);
    palletStack(lp, -0.8, floor, 1.1, -0.1, 1);
    palletStack(lp, 1.0, floor, 2.0, 0.5);
    palletStack(lp, 2.8, floor, 1.2, 0, 1);
    trafficCone(lp, -3.8, floor, 0.0);
    trafficCone(lp, 3.9, floor, 2.9);

    // Charging docks
    for (const z of [-1.6, -0.3]) {
      lp.box(0.5, 1.0, 0.9, C.dark, 6.75, floor, z);
      lp.box(0.08, 0.16, 0.6, C.green, 6.48, floor + 0.6, z);
      lp.box(1.2, 0.02, 0.9, C.yellow, 5.9, floor, z);
    }

    // Antenna
    lp.cyl(0.05, 0.1, 4.6, 5, C.steel, -7.0, 0, -1.7);
    for (const y of [3.4, 3.9]) lp.ring(0.3, 0.035, C.steelLight, -7.0, y, -1.7, { segments: 8 });
    lp.ball(0.16, C.red, -7.0, 4.7, -1.7);

    pine(lp, -8.0, 0, 2.7, 1.2);
    pine(lp, 8.3, 0, 3.0, 1.1);
    pine(lp, 4.2, 0, -8.0, 1.2);
    tree(lp, -7.3, 0, -4.6);
    tree(lp, -6.4, 0, 6.2, { s: 0.9, ry: 1 });
    bush(lp, 6.4, 0, 6.3, 1.2);

    // Heterogeneous fleet: three different robots, one track
    const fleet = [
      { robot: amr(), offset: 0 },
      { robot: tugger(), offset: track.length * 0.36 },
      { robot: forklift(), offset: track.length * 0.7 },
    ];
    for (const unit of fleet) stage.add(unit.robot);

    this.animations.push((time) => {
      for (const unit of fleet) {
        track.place(unit.robot, unit.offset + time * 2.1, floor);
        const forks = unit.robot.userData.forks;
        if (forks) forks.position.y = 0.2 + (Math.sin(time * 0.9) * 0.5 + 0.5) * 1.0;
      }
    });

    this.sign(isl, stage, 2.6, 7.4, 1.0);

    return [
      [-3.8, 1.6, 5.4],
      [3.8, 1.6, 5.4],
      [-1.3, -5.0, 5.4],
      [5.6, -4.7, 2.4],
      [2.6, 7.4, 2.0],
    ];
  }

  /**
   * Antoniq Robotics — a blueberry field and the robot that sprays it
   */
  buildAntoniq(isl, stage, lp) {
    const random = mulberry32(7.7);

    // Tilled field, three rows of blueberry bushes
    lp.box(10.4, 0.08, 6.8, C.soil, 0, -0.04, -0.8);
    for (const z of [-3.2, -0.8, 1.6]) {
      lp.box(8.6, 0.14, 1.0, C.soilLight, 0, 0.02, z);
      for (let x = -3.6; x <= 3.61; x += 1.2) {
        const s = 0.85 + random() * 0.3;
        lp.ball(0.52 * s, random() < 0.5 ? "#3f8f4f" : "#4fa35a", x, 0.48, z, { sy: 0.85, ry: random() * 3 });
        for (let i = 0; i < 5; i++) {
          const a = random() * Math.PI * 2;
          lp.ball(0.12, C.berry, x + Math.cos(a) * 0.4 * s, 0.5 + random() * 0.3, z + Math.sin(a) * 0.4 * s);
        }
      }
    }

    // Barn
    lp.push(4.5, -0.1, 4.4, -0.3);
    lp.box(2.8, 1.7, 2.3, "#c8553d", 0, 0, 0);
    lp.box(2.86, 0.1, 2.36, C.white, 0, 1.7, 0);
    lp.prism(3.1, 1.1, 2.6, "#59323a", 0, 1.8, 0);
    lp.box(1.0, 1.2, 0.08, C.white, 0, 0, 1.15);
    lp.box(0.8, 1.05, 0.1, "#8a3b2c", 0, 0.05, 1.15);
    lp.box(1.1, 0.06, 0.12, C.white, 0, 0.55, 1.15, { rz: 0.75 });
    lp.box(1.1, 0.06, 0.12, C.white, 0, 0.55, 1.15, { rz: -0.75 });
    lp.box(0.4, 0.4, 0.08, C.white, 0, 1.75, 1.3);
    lp.pop();

    // Crates of blueberries, ready to go
    crate(lp, 2.2, 0, 4.3, 0.2, 0.8, C.woodLight);
    crate(lp, 1.5, 0, 4.9, -0.3, 0.8, C.woodLight);
    for (const [x, z] of [[2.2, 4.3], [1.5, 4.9]]) {
      for (const [dx, dz] of [[-0.12, 0.1], [0.12, -0.08], [0, 0.02]]) lp.ball(0.13, C.berry, x + dx, 0.6, z + dz);
    }

    // Water tank
    lp.push(-5.6, -0.1, 3.6);
    for (const [px, pz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) lp.box(0.12, 1.1, 0.12, C.woodDark, px, 0, pz);
    lp.box(1.3, 0.1, 1.3, C.wood, 0, 1.05, 0);
    lp.cyl(0.9, 0.9, 1.3, 10, C.blueLight, 0, 1.15, 0);
    lp.cyl(0.93, 0.93, 0.1, 10, C.navy, 0, 1.5, 0);
    lp.cyl(0.93, 0.93, 0.1, 10, C.navy, 0, 2.1, 0);
    lp.cone(1.02, 0.45, 10, C.blue, 0, 2.45, 0);
    lp.pop();

    // GPS-RTK base station on its tripod, with a solar panel
    lp.push(3.5, -0.05, -5.9);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      lp.cyl(0.035, 0.035, 1.6, 4, C.dark, Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42, { ry: -a, rz: 0.27 });
    }
    lp.cyl(0.27, 0.27, 0.12, 8, C.white, 0, 1.5, 0);
    lp.cyl(0.05, 0.05, 0.22, 5, C.yellow, 0, 1.62, 0);
    lp.box(0.9, 0.05, 0.6, C.navy, 1.0, 0.45, 0.1, { rx: 0.5 });
    lp.box(0.06, 0.5, 0.06, C.steel, 1.0, 0, 0.1);
    lp.pop();

    // Scarecrow
    lp.push(-2.8, -0.05, -5.9, 0.3);
    lp.cyl(0.05, 0.05, 1.9, 5, C.woodDark, 0, 0, 0);
    lp.box(1.5, 0.08, 0.08, C.woodDark, 0, 1.25, 0);
    lp.box(0.6, 0.7, 0.24, C.red, 0, 0.8, 0);
    lp.ball(0.24, C.cream, 0, 1.75, 0);
    lp.cone(0.42, 0.3, 8, C.thatch, 0, 1.88, 0);
    lp.pop();

    fence(lp, -4.4, -4.95, 4.4, -4.95, 0);

    pine(lp, 0.3, 0, -6.7, 1.1);
    pine(lp, -5.3, 0, -5.2);
    tree(lp, 6.0, 0, -4.4, { s: 0.9 });
    palm(lp, -6.6, 0, -1.6, { ry: 2.8, h: 3.2 });

    // The sprayer loops around the middle row
    const track = roundedTrack(0, -0.8, 10.4, 2.4, 1.19);
    const robot = sprayer();
    stage.add(robot);

    this.animations.push((time) => {
      track.place(robot, time * 1.5, 0);
      const jets = robot.userData.mist.children;
      for (let i = 0; i < jets.length; i++) {
        jets[i].scale.y = 0.8 + 0.3 * Math.sin(time * 14 + i * 1.7);
      }
    });

    this.sign(isl, stage, -0.2, 6.3, 1.3);

    return [
      [-2.6, -0.8, 4.4],
      [2.6, -0.8, 4.4],
      [0, -0.8, 4.4],
      [4.5, 4.4, 2.3],
      [-5.6, 3.6, 1.3],
      [-0.2, 6.3, 2.2],
      [1.9, 4.6, 1],
    ];
  }

  /**
   * Taipei — NTU, a tower, a robot arm stacking blocks and a beach-cleaning rover
   */
  buildTaipei(isl, stage, lp, raw) {
    // Tower: stacked flared tiers
    lp.push(-4.2, -0.1, -3.2, Math.PI / 4);
    lp.cyl(2.0, 2.2, 0.7, 4, C.steel, 0, 0, 0);
    lp.cyl(1.25, 1.75, 1.5, 4, "#3a938a", 0, 0.7, 0);
    let y = 2.2;
    for (let i = 0; i < 7; i++) {
      lp.cyl(1.3, 1.0, 0.78, 4, i % 2 ? "#4bb0a5" : "#3f9d94", 0, y, 0);
      lp.cyl(1.38, 1.38, 0.08, 4, "#2f7f78", 0, y + 0.78, 0);
      y += 0.86;
    }
    lp.cyl(0.75, 0.95, 0.6, 4, "#3f9d94", 0, y, 0);
    lp.cyl(0.4, 0.55, 0.6, 4, "#2f7f78", 0, y + 0.6, 0);
    lp.cyl(0.04, 0.14, 1.7, 4, C.steel, 0, y + 1.2, 0);
    lp.pop();

    // University hall
    lp.push(2.6, -0.1, -4.4);
    lp.box(5.2, 0.2, 2.5, C.stone, 0, 0, 0);
    lp.box(5.0, 1.9, 2.3, C.brick, 0, 0.1, 0);
    lp.box(5.3, 0.25, 2.6, C.brickDark, 0, 2.0, 0);
    lp.box(1.9, 2.5, 2.5, "#c15f45", 0, 0.1, 0.1);
    lp.prism(2.2, 0.8, 2.7, C.brickDark, 0, 2.6, 0.1);
    for (let x = -0.72; x <= 0.73; x += 0.48) lp.cyl(0.09, 0.09, 2.0, 6, C.white, x, 0.1, 1.5);
    lp.box(2.2, 0.16, 0.5, C.white, 0, 2.1, 1.5);
    lp.box(2.5, 0.14, 0.8, C.stone, 0, 0, 1.6);
    lp.box(0.6, 1.2, 0.08, C.brickDark, 0, 0.1, 1.36);
    for (const x of [-2.0, -1.4, 1.4, 2.0]) {
      lp.box(0.4, 0.74, 0.06, C.white, x, 0.64, 1.15);
      lp.box(0.3, 0.64, 0.08, C.glassDark, x, 0.7, 1.15);
    }
    lp.pop();

    // Palm boulevard leading to the hall
    lp.box(1.4, 0.06, 6.4, "#eadcbd", 2.6, -0.02, 0.5);
    for (const z of [-0.9, 1.1, 3.1]) {
      palm(lp, 1.3, 0, z, { ry: 3.1, h: 2.7, lean: 0.08, crown: 0.72 });
      palm(lp, 3.9, 0, z, { ry: 0, h: 2.7, lean: 0.08, crown: 0.72 });
    }

    // Robot arm cell: table, feed stack and the stack being built
    lp.push(-3.3, -0.05, 2.7);
    lp.box(4.3, 0.03, 2.5, C.yellow, 0, 0.04, 0);
    lp.box(4.0, 0.035, 2.2, C.concrete, 0, 0.04, 0);
    lp.box(3.5, 0.12, 1.6, C.dark, 0, 0.05, 0);
    lp.box(3.6, 0.45, 1.7, C.concreteDark, 0, 0.15, 0);
    lp.cyl(0.34, 0.42, 0.32, 8, C.dark, 0, 0.6, -0.2);
    [C.red, C.yellow, C.blue].forEach((color, i) => lp.box(0.42, 0.28, 0.42, color, 1.2, 0.6 + i * 0.28, 0.22, { ry: i * 0.3 }));
    lp.box(0.42, 0.28, 0.42, C.green, -1.2, 0.6, 0.22);
    lp.pop();

    const arm = robotArm();
    arm.position.set(-3.3, 1.42, 2.5);
    stage.add(arm);

    // Bubble tea stand, with its sign on the roof
    lp.push(6.0, -0.05, 2.3, -0.5);
    lp.box(1.5, 1.4, 1.2, "#fff1c9", 0, 0, 0);
    lp.box(1.3, 0.5, 0.1, C.dark, 0, 0.75, 0.6);
    lp.box(1.7, 0.1, 0.5, C.wood, 0, 0.66, 0.7);
    lp.box(1.8, 0.1, 1.5, C.red, 0, 1.4, 0);
    lp.box(1.8, 0.08, 0.7, C.white, 0, 1.36, 0.9, { rx: 0.4 });
    lp.cyl(0.4, 0.28, 0.9, 8, "#d9a679", 0, 1.5, 0);
    lp.dome(0.42, C.white, 0, 2.4, 0);
    lp.cyl(0.06, 0.06, 0.9, 5, "#ff8fab", 0.1, 2.3, 0, { rz: -0.25 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      lp.ball(0.09, C.black, Math.cos(a) * 0.3, 1.62, Math.sin(a) * 0.3);
    }
    lp.pop();

    pine(lp, -7.0, 0, 0.9, 1.2);
    pine(lp, -1.2, 0, -6.9, 1.1);
    bush(lp, -6.2, 0, 4.2, 1.3);
    bush(lp, 5.6, 0, -1.6, 1.1);

    // Beach-cleaning rover patrolling the south-west shore
    const rover = beachRover();
    rover.scale.setScalar(isl.scale);
    stage.parent.add(rover);
    // A few bits of rubbish for it to pick up
    for (const a of [2.15, 2.5, 2.85, 3.15]) {
      const p = groundPoint(isl, a, 0.92);
      raw.box(0.3, 0.3, 0.3, a > 2.3 ? C.red : C.blue, p.x, p.y, p.z, { ry: a, rz: 0.4 });
    }

    this.animations.push((time) => {
      // Arm: swing between the two stacks, dipping at each end
      const swing = Math.cos(time * 0.9);
      const dip = Math.pow(Math.abs(swing), 5);
      arm.rotation.y = -Math.PI / 2 + swing * 1.25;
      arm.userData.shoulder.rotation.z = 0.95 - dip * 0.5;
      arm.userData.elbow.rotation.z = -1.5 - dip * 0.35;
      arm.userData.block.visible = Math.sin(time * 0.9) > 0;

      const a = 2.6 + Math.sin(time * 0.2) * 0.5;
      const p = groundPoint(isl, a, 0.9);
      rover.position.set(p.x, p.y - 0.02, p.z);
      rover.rotation.y = -a - Math.PI / 2;
    });

    this.sign(isl, stage, -1.4, 6.4, 1.3);

    return [
      [-4.2, -3.2, 3.0],
      [2.6, -4.4, 3.6],
      [2.6, 0.5, 2.6],
      [-3.3, 2.7, 3.0],
      [6.0, 2.3, 1.5],
      [-1.4, 6.4, 2.2],
    ];
  }

  /**
   * Skills Reef — a rock with a flag and a chest; the crates floating around
   * it are created in Floaters.js
   */
  buildSkillsReef(isl, stage, lp, raw) {
    lp.cyl(0.05, 0.07, 3.4, 5, C.white, -0.5, -0.1, -1.0);
    lp.box(1.2, 0.7, 0.05, "#ff6b4a", 0.12, 2.5, -1.0);
    lp.box(1.2, 0.24, 0.06, C.yellow, 0.12, 2.73, -1.0);
    lp.ball(0.09, C.yellow, -0.5, 3.35, -1.0);

    // An open chest
    lp.push(1.4, -0.05, -0.5, -0.5);
    lp.box(0.9, 0.5, 0.6, C.wood, 0, 0, 0);
    lp.box(0.94, 0.08, 0.64, C.woodDark, 0, 0.14, 0);
    lp.box(0.9, 0.12, 0.6, C.woodDark, 0, 0.62, -0.42, { rx: -1.1 });
    for (const [x, z] of [[-0.2, 0.05], [0.1, -0.1], [0.24, 0.1], [0, 0.12]]) lp.ball(0.13, C.gold, x, 0.52, z);
    lp.pop();

    for (const [a, t, s] of [[0.4, 0.8, 1.1], [2.6, 0.78, 0.9], [4.4, 0.82, 1.0], [5.5, 0.7, 0.7]]) {
      const p = groundPoint(isl, a, t);
      boulder(raw, p.x, p.y, p.z, s, C.rock[Math.round(a) % 3]);
    }

    this.sign(isl, stage, 0.1, 1.4, 1.4);

    return [[0, 0, 3]];
  }

  /**
   * Beyond the code — a classroom under the trees, a trophy and rescued food
   */
  buildBeyond(isl, stage, lp, raw) {
    // Thatched hut
    lp.push(-2.6, -0.1, -1.9);
    lp.cyl(1.3, 1.3, 1.4, 10, "#ead7ad", 0, 0, 0);
    lp.cone(2.05, 1.5, 10, C.thatch, 0, 1.36, 0);
    lp.cone(1.2, 0.9, 10, C.thatchDark, 0, 2.1, 0);
    lp.box(0.56, 1.0, 0.14, "#7a4a2b", 0, 0, 1.26);
    lp.box(0.14, 0.4, 0.4, C.dark, 1.26, 0.7, 0);
    lp.pop();

    // Open-air classroom: a blackboard with a greeting in each language…
    const easel = new THREE.Group();
    easel.position.set(1.7, -0.1, -2.4);
    easel.rotation.x = -0.35;
    easel.add(
      new LowPoly()
        .box(0.1, 2.1, 0.1, C.woodDark, -1.35, 0, 0)
        .box(0.1, 2.1, 0.1, C.woodDark, 1.35, 0, 0)
        .box(2.9, 1.44, 0.1, C.wood, 0, 0.66, 0)
        .build()
    );
    const board = makeLabel("Olá · Hello\nHola · Bonjour · 你好", 1.22, {
      color: "#fdf8ec",
      background: "#2f5d50",
      size: 64,
      weight: 700,
      padding: 0.5,
    });
    board.position.set(0, 1.38, 0.06);
    easel.add(board);
    stage.add(easel);

    // …and two rows of benches facing it
    for (const z of [-0.9, 0.1]) {
      bench(lp, 0.9, 0, z, Math.PI);
      bench(lp, 2.5, 0, z, Math.PI);
    }

    // Best Presentation Award
    lp.push(4.0, -0.1, 1.9);
    lp.box(0.9, 0.2, 0.9, C.stone, 0, 0, 0);
    lp.box(0.7, 0.6, 0.7, C.white, 0, 0.2, 0);
    lp.cyl(0.16, 0.24, 0.12, 8, C.gold, 0, 0.8, 0);
    lp.cyl(0.05, 0.05, 0.22, 6, C.gold, 0, 0.92, 0);
    lp.cyl(0.36, 0.14, 0.5, 8, C.yellow, 0, 1.12, 0);
    lp.ring(0.14, 0.035, C.gold, 0.4, 1.4, 0, { rx: Math.PI / 2, segments: 8 });
    lp.ring(0.14, 0.035, C.gold, -0.4, 1.4, 0, { rx: Math.PI / 2, segments: 8 });
    lp.pop();

    // REFOOD: crates of rescued food
    lp.push(0.9, -0.05, 2.5, 0.25);
    lp.box(1.0, 0.45, 0.76, C.wood, 0, 0, 0);
    lp.box(1.04, 0.08, 0.8, C.woodDark, 0, 0.32, 0);
    for (const [x, z, color] of [[-0.26, 0.1, C.red], [0.1, -0.12, C.orange], [0.3, 0.14, C.green], [-0.05, 0.18, C.yellow], [-0.3, -0.16, C.green]]) {
      lp.ball(0.18, color, x, 0.5, z);
    }
    lp.box(0.8, 0.4, 0.6, C.woodLight, 1.0, 0, -0.3, { ry: 0.5 });
    for (const [x, z] of [[0.9, -0.3], [1.14, -0.24]]) lp.cyl(0.07, 0.09, 0.5, 5, C.orange, x, 0.3, z, { rz: 0.3 });
    lp.pop();
    const refood = makeLabel("REFOOD", 0.26, { color: "#fdf8ec", background: "#2f9e6b", size: 64, padding: 0.3 });
    refood.position.set(1.0, 0.2, 2.89);
    refood.rotation.y = 0.25;
    stage.add(refood);

    acacia(lp, -0.3, 0, -4.4, { s: 1.05 });
    palm(lp, -4.6, 0, 0.6, { ry: 2.8 });
    palm(lp, 4.7, 0, -1.3, { ry: 5.5, h: 3.8 });

    const shade = groundPoint(isl, 2.5, 0.9);
    parasol(raw, shade.x, shade.y, shade.z, C.yellow);
    towel(raw, shade.x - 0.4, shade.y + 0.03, shade.z + 1.0, 1.2, "#ff8fab");

    this.sign(isl, stage, -2.7, 3.7, 1.2);

    return [
      [-2.6, -1.9, 2.3],
      [1.7, -1.2, 2.6],
      [4.0, 1.9, 0.9],
      [1.3, 2.4, 1.5],
      [-2.7, 3.7, 2.0],
    ];
  }

  /**
   * The Lighthouse — contact
   */
  buildLighthouse(isl, stage, lp, raw) {
    const lampY = lighthouse(lp, 0, 0, -0.9);

    // The lamp glows, the beams sweep round
    const lamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.7, 0.95, 8),
      new THREE.MeshBasicMaterial({ color: "#fff1a8" })
    );
    lamp.position.set(0, lampY + 0.5, -0.9);
    stage.add(lamp);

    const beams = new THREE.Group();
    beams.position.copy(lamp.position);
    const beamGeometry = new THREE.CylinderGeometry(2.0, 0.3, 14, 10, 1, true).rotateZ(-Math.PI / 2).translate(7.5, 0, 0);
    const beamMaterial = new THREE.MeshBasicMaterial({
      color: "#fff6c9",
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    for (const ry of [0, Math.PI]) {
      const beam = new THREE.Mesh(beamGeometry, beamMaterial);
      beam.rotation.y = ry;
      beams.add(beam);
    }
    stage.add(beams);
    this.animations.push((time) => {
      beams.rotation.y = time * 0.5;
    });

    // Keeper's cottage
    cottage(lp, 2.7, 0, 1.7, -0.4, C.white, { w: 1.6, h: 1.25, d: 1.5, roofH: 0.85, roof: C.red });

    // Radio mast: this is where signals get sent from
    lp.push(-3.1, -0.1, -1.3);
    lp.cyl(0.04, 0.09, 3.4, 5, C.steel, 0, 0, 0);
    for (const [y, w] of [[1.6, 0.9], [2.2, 0.7], [2.8, 0.5]]) lp.box(w, 0.05, 0.05, C.steel, 0, y, 0);
    lp.ball(0.11, C.red, 0, 3.45, 0);
    lp.pop();

    // Stepping stones from the door down to the pier
    for (const t of [0.34, 0.46, 0.6, 0.72, 0.82]) {
      const p = groundPoint(isl, Math.PI / 2 + (t - 0.5) * 0.25, t);
      raw.cyl(0.42, 0.48, 0.14, 7, C.rockTop[0], p.x, p.y - 0.02, p.z, { ry: t * 9 });
    }

    // Mailbox by the pier — it is the contact island after all
    const mail = groundPoint(isl, Math.PI / 2 - 0.3, 0.66);
    raw.box(0.12, 1.0, 0.12, C.woodDark, mail.x, mail.y - 0.1, mail.z);
    raw.box(0.46, 0.34, 0.66, C.blue, mail.x, mail.y + 0.9, mail.z);
    raw.box(0.05, 0.34, 0.16, C.red, mail.x + 0.25, mail.y + 1.06, mail.z + 0.1);

    for (const [a, t, s] of [[3.6, 0.8, 1.3], [5.6, 0.78, 1.1], [2.9, 0.7, 0.9], [0.5, 0.82, 0.9], [4.6, 0.82, 1.2], [2.2, 0.86, 0.8], [6.1, 0.66, 0.7]]) {
      const p = groundPoint(isl, a, t);
      boulder(raw, p.x, p.y, p.z, s, C.rock[Math.round(a * 2) % 3]);
    }

    this.sign(isl, stage, -2.6, 3.0, 1.0);

    return [[0, 0.2, 4.2]];
  }

  /**
   * Seagulls circling above the islands
   */
  setSeagulls() {
    const wingGeometry = new THREE.BufferGeometry();
    wingGeometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([0, 0, -0.18, 0, 0, 0.18, 0.1, 0, 1.0, 0, 0, -0.18, 0.1, 0, 1.0, -0.25, 0, 0.9], 3)
    );
    const material = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide });
    const random = mulberry32(0.9);

    this.gulls = [];
    for (const isl of islands) {
      const count = isl.R > 10 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const gull = new THREE.Group();
        const body = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.7, 4).rotateZ(-Math.PI / 2), material);
        const left = new THREE.Mesh(wingGeometry, material);
        const right = new THREE.Mesh(wingGeometry, material);
        right.scale.z = -1;
        gull.add(body, left, right);
        this.scene.add(gull);

        this.gulls.push({
          gull,
          left,
          right,
          isl,
          radius: isl.R * (0.6 + random() * 0.6) + 4,
          height: 9 + random() * 3,
          speed: (0.25 + random() * 0.2) * (random() < 0.5 ? -1 : 1),
          phase: random() * 10,
        });
      }
    }
  }

  update(dt) {
    const time = this.world.waves.time;

    for (const animation of this.animations) animation(time, dt);

    for (const g of this.gulls) {
      const a = g.phase + time * g.speed;
      g.gull.position.set(
        g.isl.x + Math.cos(a) * g.radius,
        g.height + Math.sin(time * 0.7 + g.phase),
        g.isl.z + Math.sin(a) * g.radius
      );
      // Face along the circle, and flap
      g.gull.rotation.y = -a - (Math.PI / 2) * Math.sign(g.speed);
      const flap = Math.sin(time * 7 + g.phase) * 0.55;
      g.left.rotation.x = -flap;
      g.right.rotation.x = flap;
    }
  }
}
