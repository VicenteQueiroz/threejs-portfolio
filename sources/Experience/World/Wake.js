import * as THREE from "three";

const MAX = 260;

/**
 * Foam left behind by the boat: flat hexagons that pop up at the stern,
 * spread into a V and shrink away. One instanced mesh, no textures.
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

      // Spawn rate follows the speed; the engine churns a bit even when idle
      this.spawnCarry += dt * (speed * 9 + Math.abs(boat.throttle) * 8);

      while (this.spawnCarry > 1) {
        this.spawnCarry -= 1;
        const side = Math.random() < 0.5 ? -1 : 1;
        const fast = Math.min(1, speed / 12);

        if (Math.random() < 0.55) {
          // Propeller wash, straight behind the motor
          const jitter = (Math.random() - 0.5) * 0.5;
          this.spawn(
            boat.x - fx * 2.3 + rx * jitter,
            boat.z - fz * 2.3 + rz * jitter,
            -fx * speed * 0.15 + rx * jitter,
            -fz * speed * 0.15 + rz * jitter,
            0.12 + Math.random() * 0.17 + fast * 0.08,
            1.1 + Math.random() * 1.1
          );
        } else if (speed > 2) {
          // Bow wave, peeling away to both sides
          const spread = 0.8 + fast * 1.6;
          this.spawn(
            boat.x + fx * 0.9 + rx * side * 0.75,
            boat.z + fz * 0.9 + rz * side * 0.75,
            rx * side * spread + fx * speed * 0.12,
            rz * side * spread + fz * speed * 0.12,
            0.1 + Math.random() * 0.16 + fast * 0.1,
            1.4 + Math.random() * 1.4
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
