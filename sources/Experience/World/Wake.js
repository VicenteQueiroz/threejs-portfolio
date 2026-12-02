import * as THREE from "three";

const MAX = 260;

/**
 * Foam left behind by the ship: flat hexagons that curl off the bow, trail
 * from the stern and shrink away. One instanced mesh, no textures.
 */
export default class Wake {
  constructor(world) {
    this.world = world;
    this.particles = [];
    this.spawnCarry = 0;

    const geometry = new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({ color: "#ffffff", depthWrite: false, fog: false });

    this.mesh = new THREE.InstancedMesh(geometry, material, MAX);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    world.scene.add(this.mesh);

    this.matrix = new THREE.Matrix4();
    this.color = new THREE.Color();
  }

  spawn(x, z, vx, vz, size, life) {
    if (this.particles.length >= MAX) this.particles.shift();
    this.particles.push({ x, z, vx, vz, size, life, age: 0, turn: Math.random() * Math.PI });
  }

  /** A ring of foam, for bumps. */
  splash(x, z, strength = 1) {
    const count = 6 + Math.round(strength * 8);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random();
      const speed = 1.5 + strength * 3 * Math.random();
      this.spawn(x, z, Math.cos(a) * speed, Math.sin(a) * speed, 0.25 + Math.random() * 0.3, 0.7 + Math.random() * 0.5);
    }
  }

  update(dt) {
    const boat = this.world.boat;
    const waves = this.world.waves;

    if (boat) {
      const speed = Math.abs(boat.speed);
      const fx = Math.cos(boat.heading);
      const fz = -Math.sin(boat.heading);
      const rx = Math.sin(boat.heading);
      const rz = Math.cos(boat.heading);

      // No way on, no wake
      this.spawnCarry += dt * Math.max(0, speed - 0.4) * 8;

      while (this.spawnCarry > 1) {
        this.spawnCarry -= 1;
        const side = Math.random() < 0.5 ? -1 : 1;
        const fast = Math.min(1, speed / 12);

        if (Math.random() < 0.4) {
          // The water closing behind the rudder
          const jitter = (Math.random() - 0.5) * 0.9;
          this.spawn(
            boat.x - fx * 3.0 + rx * jitter,
            boat.z - fz * 3.0 + rz * jitter,
            -fx * speed * 0.1 + rx * jitter * 0.8,
            -fz * speed * 0.1 + rz * jitter * 0.8,
            0.1 + Math.random() * 0.14 + fast * 0.07,
            1.2 + Math.random() * 1.2
          );
        } else if (speed > 1.5) {
          // Bow wave, peeling away to both sides
          const spread = 0.9 + fast * 1.7;
          this.spawn(
            boat.x + fx * 2.0 + rx * side * 0.55,
            boat.z + fz * 2.0 + rz * side * 0.55,
            rx * side * spread + fx * speed * 0.14,
            rz * side * spread + fz * speed * 0.14,
            0.09 + Math.random() * 0.14 + fast * 0.08,
            1.5 + Math.random() * 1.5
          );
        }
      }
    }

    let count = 0;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }

      const drag = Math.exp(-1.6 * dt);
      p.vx *= drag;
      p.vz *= drag;
      p.x += p.vx * dt;
      p.z += p.vz * dt;

      // Pop in quickly, then shrink away
      const t = p.age / p.life;
      const scale = p.size * Math.min(1, t * 8) * (1 - t * t) * (1 + t * 1.2);

      this.matrix.makeRotationY(p.turn);
      this.matrix.scale(_scale.set(scale, 1, scale));
      this.matrix.setPosition(p.x, waves.height(p.x, p.z) + 0.09, p.z);
      this.mesh.setMatrixAt(count, this.matrix);

      // Foam dissolves into the colour of the water
      this.mesh.setColorAt(count, this.color.copy(FOAM).lerp(WATER, t * t));
      count++;
    }

    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

const _scale = new THREE.Vector3();
const FOAM = new THREE.Color("#ffffff");
const WATER = new THREE.Color("#7fd3e3");
