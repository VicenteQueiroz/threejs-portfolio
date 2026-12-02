import * as THREE from "three";

// Blowing the same way the swell runs (see Waves.js): towards the west-north-west.
// Angles follow the boat's heading convention: direction = (cos a, -sin a).
const PREVAILING = 2.8;
const SPEED = 16; // of the air, at strength 1 — always faster than the ship

const STREAKS = 14;
const SEGMENTS = 14;

/**
 * The wind: one direction and strength for the whole archipelago. It veers
 * slowly either side of the prevailing direction and comes in gusts.
 *
 * The caravel trims its sails to it (Boat.js / Caravel.js); the white streaks
 * drawn here are what makes it visible on open water.
 */
export default class Wind {
  constructor(world) {
    this.world = world;
    this.time = 0;

    this.angle = PREVAILING;
    this.strength = 0.8; // roughly 0.55 (light airs) to 1.15 (a gust)
    this.speed = SPEED * this.strength;
    this.x = Math.cos(this.angle); // unit vector, where it blows *towards*
    this.z = -Math.sin(this.angle);

    this.setStreaks();
    this.update(0);
  }

  setStreaks() {
    // A ribbon along X, 0 (upwind end) to 1 (downwind end)
    const ribbon = new THREE.PlaneGeometry(1, 1, SEGMENTS, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);

    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = ribbon.index;
    geometry.setAttribute("position", ribbon.attributes.position);
    geometry.instanceCount = STREAKS;

    this.origins = new THREE.InstancedBufferAttribute(new Float32Array(STREAKS * 3), 3);
    this.directions = new THREE.InstancedBufferAttribute(new Float32Array(STREAKS * 2), 2);
    this.params = new THREE.InstancedBufferAttribute(new Float32Array(STREAKS * 3), 3); // progress, length, seed
    this.origins.setUsage(THREE.DynamicDrawUsage);
    this.directions.setUsage(THREE.DynamicDrawUsage);
    this.params.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("aOrigin", this.origins);
    geometry.setAttribute("aDirection", this.directions);
    geometry.setAttribute("aParams", this.params);

    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec3 aOrigin;
        attribute vec2 aDirection;
        attribute vec3 aParams;
        varying float vAlpha;

        void main() {
          float u = position.x;
          float progress = aParams.x;
          float seed = aParams.z;

          // A lazy S-bend, tapering to a point at both ends
          float bend = sin(u * 4.2 + seed * 6.283) * 0.55 + sin(u * 9.0 + seed * 11.0) * 0.12;
          float width = 0.13 * sin(3.14159 * u);
          vec2 across = vec2(-aDirection.y, aDirection.x);

          vec3 p = aOrigin;
          p.xz += aDirection * (u - 0.5) * aParams.y + across * (bend + position.z * width);
          p.y += sin(u * 3.0 + seed * 9.0) * 0.18;

          // It draws itself downwind, then wipes away from the tail
          float head = progress * 1.7;
          float tail = head - 0.7;
          vAlpha = smoothstep(tail, tail + 0.3, u) * (1.0 - smoothstep(head - 0.12, head, u));

          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;

        void main() {
          gl_FragColor = vec4(1.0, 1.0, 1.0, vAlpha * 0.62);
        }
      `,
    });

    this.streaks = [];
    for (let i = 0; i < STREAKS; i++) this.streaks.push({ age: 0, life: 0 });
    this.spawnCarry = 0;

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4; // over the sea and the wake
    this.world.scene.add(this.mesh);
  }

  update(dt) {
    this.time += dt;
    const t = this.time;

    this.angle = PREVAILING + 0.6 * Math.sin(t * 0.037 + 0.4) + 0.22 * Math.sin(t * 0.113 + 2.0);
    const gust = Math.max(0, Math.sin(t * 0.41) * Math.sin(t * 0.17 + 1.0));
    this.strength = 0.72 + 0.14 * Math.sin(t * 0.071 + 1.3) + 0.3 * gust * gust;
    this.speed = SPEED * this.strength;
    this.x = Math.cos(this.angle);
    this.z = -Math.sin(this.angle);

    this.updateStreaks(dt);
  }

  updateStreaks(dt) {
    const camera = this.world.experience.camera;
    const centre = camera.targetEased;
    const reach = Math.max(20, camera.distance.value * 0.85);

    // More of them in a gust
    this.spawnCarry += dt * 2.6 * this.strength * this.strength;

    for (let i = 0; i < STREAKS; i++) {
      const streak = this.streaks[i];

      if (streak.age >= streak.life) {
        if (this.spawnCarry < 1) {
          this.params.setX(i, 0);
          continue;
        }
        this.spawnCarry -= 1;

        const a = Math.random() * Math.PI * 2;
        const d = Math.sqrt(Math.random()) * reach;
        streak.age = 0;
        streak.life = 1.7 + Math.random() * 1.2;
        streak.x = centre.x + Math.cos(a) * d;
        streak.z = centre.z + Math.sin(a) * d;
        streak.dx = this.x;
        streak.dz = this.z;

        this.origins.setY(i, 1.4 + Math.random() * 3.8);
        this.directions.setXY(i, streak.dx, streak.dz);
        this.params.setY(i, 6 + Math.random() * 6);
        this.params.setZ(i, Math.random());
      }

      streak.age += dt;
      streak.x += streak.dx * this.speed * 0.55 * dt;
      streak.z += streak.dz * this.speed * 0.55 * dt;

      this.origins.setX(i, streak.x);
      this.origins.setZ(i, streak.z);
      this.params.setX(i, Math.min(1, streak.age / streak.life));
    }
    this.spawnCarry = Math.min(this.spawnCarry, 2);

    this.origins.needsUpdate = true;
    this.directions.needsUpdate = true;
    this.params.needsUpdate = true;
  }
}
