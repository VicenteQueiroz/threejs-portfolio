import * as THREE from "three";
import vertexShader from "../shaders/sea/vertex.glsl";
import fragmentShader from "../shaders/sea/fragment.glsl";
import { islands, rocks, WORLD_RADIUS } from "./layout.js";

const CELL = 1.5;
const SEGMENTS = 260;

export const SEA_COLORS = {
  deep: "#1a8fb5",
  mid: "#2bb0c4",
  shallow: "#9be8d8",
  foam: "#ffffff",
  accent: "#ffc93c",
  fog: "#c9eef0",
};

/**
 * One big low-poly plane that follows the boat (snapped to its own grid so
 * the facets never swim). Waves, shoreline foam and the mooring rings are all
 * drawn by the shader.
 */
export default class Sea {
  constructor(world) {
    this.world = world;
    this.scene = world.scene;

    const geometry = new THREE.PlaneGeometry(CELL * SEGMENTS, CELL * SEGMENTS, SEGMENTS, SEGMENTS);
    geometry.rotateX(-Math.PI / 2);

    const islandUniforms = [];
    const zoneUniforms = [];
    for (let i = 0; i < 8; i++) {
      const isl = islands[i];
      islandUniforms.push(isl ? new THREE.Vector4(isl.x, isl.z, isl.R, isl.seed) : new THREE.Vector4());
      zoneUniforms.push(isl ? new THREE.Vector4(isl.zone.x, isl.zone.z, isl.zone.r, 0) : new THREE.Vector4());
    }

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      defines: { ROCKS: rocks.length },
      uniforms: {
        uTime: { value: 0 },
        uCell: { value: CELL },
        uWaves: { value: world.waves.list.map((w) => new THREE.Vector4(w.dx, w.dz, w.k, w.amp)) },
        uWaveOmega: { value: world.waves.list.map((w) => w.omega) },
        uIslands: { value: islandUniforms },
        uZones: { value: zoneUniforms },
        uBoat: { value: new THREE.Vector4(0, 0, 1, 0) },
        uRocks: { value: rocks.map(([x, z, r]) => new THREE.Vector3(x, z, r)) },
        uDeep: { value: new THREE.Color(SEA_COLORS.deep) },
        uMid: { value: new THREE.Color(SEA_COLORS.mid) },
        uShallow: { value: new THREE.Color(SEA_COLORS.shallow) },
        uFoam: { value: new THREE.Color(SEA_COLORS.foam) },
        uAccent: { value: new THREE.Color(SEA_COLORS.accent) },
        uFogColor: { value: new THREE.Color(SEA_COLORS.fog) },
        uSunDir: { value: world.environment.sunDirection },
        uFogNear: { value: 60 },
        uFogFar: { value: 200 },
        uWorldRadius: { value: WORLD_RADIUS },
      },
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.frustumCulled = false;
    // Drawn after the boat's water mask (see Boat.js) so the hull stays dry
    this.mesh.renderOrder = 2;
    this.scene.add(this.mesh);
  }

  update(dt) {
    const uniforms = this.material.uniforms;
    uniforms.uTime.value = this.world.waves.time;

    // Follow the camera target, one grid cell at a time
    const target = this.world.experience.camera.targetEased;
    this.mesh.position.x = Math.round(target.x / CELL) * CELL;
    this.mesh.position.z = Math.round(target.z / CELL) * CELL;

    const fog = this.scene.fog;
    uniforms.uFogNear.value = fog.near;
    uniforms.uFogFar.value = fog.far;

    const boat = this.world.boat;
    if (boat) {
      uniforms.uBoat.value.set(boat.x, boat.z, Math.cos(boat.heading), Math.sin(boat.heading));
    }

    // Ease the mooring rings in and out
    const activeId = this.world.activeZone;
    for (let i = 0; i < islands.length; i++) {
      const zone = uniforms.uZones.value[i];
      const target = islands[i].id === activeId ? 1 : 0;
      zone.w += (target - zone.w) * Math.min(1, dt * 5);
    }
  }
}
