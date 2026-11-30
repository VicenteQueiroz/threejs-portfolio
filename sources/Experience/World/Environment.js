import * as THREE from "three";
import { SEA_COLORS } from "./Sea.js";

/**
 * Sky colour, haze and the sun. The shadow frustum follows the camera target
 * so only what is on screen gets shadow-map resolution.
 */
export default class Environment {
  constructor(world) {
    this.world = world;
    this.scene = world.scene;

    this.sunDirection = new THREE.Vector3(-0.62, 1, 0.34).normalize();

    this.scene.background = new THREE.Color(SEA_COLORS.fog);
    this.scene.fog = new THREE.Fog(SEA_COLORS.fog, 60, 200);

    this.hemisphere = new THREE.HemisphereLight("#eaf8ff", "#6fb3a5", 1.7);
    this.scene.add(this.hemisphere);

    this.sun = new THREE.DirectionalLight("#fff4dd", 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 220;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);

    this.setShadowSize(48);
  }

  setShadowSize(size) {
    if (this.shadowSize === size) return;
    this.shadowSize = size;

    const camera = this.sun.shadow.camera;
    camera.left = -size;
    camera.right = size;
    camera.top = size;
    camera.bottom = -size;
    camera.updateProjectionMatrix();
  }

  update() {
    const camera = this.world.experience.camera;
    const target = camera.targetEased;

    this.sun.target.position.set(target.x, 0, target.z - 6);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDirection, 110);

    // Zoomed out, cover more ground with the shadow map
    this.setShadowSize(camera.distance.value > 70 ? 110 : 48);

    // Haze starts behind the action and thickens towards the horizon
    this.scene.fog.near = camera.distance.value * 1.5;
    this.scene.fog.far = camera.distance.value * 3.6 + 30;
  }
}
