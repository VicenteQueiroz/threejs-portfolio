import * as THREE from "three";
import { clamp, wrapAngle } from "../Utils/math.js";
import { islands, islandRadius, segments, WORLD_RADIUS } from "./layout.js";

const CELL = 2.5;
const HALF = WORLD_RADIUS + 5;
const SIZE = Math.ceil((HALF * 2) / CELL);
const CLEARANCE = 3.4;
const LOOKAHEAD = 7;
const MAX_DOTS = 160;

/**
 * Autopilot — because a robotics portfolio should be able to navigate itself.
 *
 *  1. Occupancy grid built once from the islands and piers (inflated by the
 *     boat's clearance).
 *  2. A* (8-connected, octile heuristic) from the boat to the goal.
 *  3. Line-of-sight smoothing to drop the grid staircase.
 *  4. Pure-pursuit steering along the result, slowing down on arrival.
 *
 * Any manual input cancels it (see World.js).
 */
export default class Navigator {
  constructor(world) {
    this.world = world;
    this.active = false;
    this.path = [];
    this.progress = 0; // index of the segment being followed
    this.goalId = null;
    this.command = { throttle: 0, steer: 0 };

    this.buildGrid();
    this.setDots();
  }

  /**
   * Grid
   */
  buildGrid() {
    this.grid = new Uint8Array(SIZE * SIZE);

    for (let j = 0; j < SIZE; j++) {
      for (let i = 0; i < SIZE; i++) {
        const x = -HALF + (i + 0.5) * CELL;
        const z = -HALF + (j + 0.5) * CELL;
        if (this.blockedAt(x, z)) this.grid[j * SIZE + i] = 1;
      }
    }
  }

  blockedAt(x, z) {
    if (Math.hypot(x, z) > WORLD_RADIUS - 6) return true;

    for (const isl of islands) {
      const dx = x - isl.x;
      const dz = z - isl.z;
      const d = Math.hypot(dx, dz);
      if (d < isl.R * 1.2 + CLEARANCE && d < islandRadius(isl, Math.atan2(dz, dx)) + CLEARANCE) return true;
    }

    for (const s of segments) {
      const ex = s.bx - s.ax;
      const ez = s.bz - s.az;
      const t = clamp(((x - s.ax) * ex + (z - s.az) * ez) / (ex * ex + ez * ez), 0, 1);
      if (Math.hypot(x - s.ax - ex * t, z - s.az - ez * t) < s.r + CLEARANCE - 0.6) return true;
    }

    return false;
  }

  cellOf(x, z) {
    return {
      i: clamp(Math.floor((x + HALF) / CELL), 0, SIZE - 1),
      j: clamp(Math.floor((z + HALF) / CELL), 0, SIZE - 1),
    };
  }

  isFree(x, z) {
    const { i, j } = this.cellOf(x, z);
    return this.grid[j * SIZE + i] === 0;
  }

  /** Closest free cell, spiralling outwards. */
  nearestFree(cell) {
    if (!this.grid[cell.j * SIZE + cell.i]) return cell;
    for (let radius = 1; radius < 14; radius++) {
      for (let dj = -radius; dj <= radius; dj++) {
        for (let di = -radius; di <= radius; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== radius) continue;
          const i = cell.i + di;
          const j = cell.j + dj;
          if (i < 0 || j < 0 || i >= SIZE || j >= SIZE) continue;
          if (!this.grid[j * SIZE + i]) return { i, j };
        }
      }
    }
    return cell;
  }

  lineOfSight(a, b) {
    const distance = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.ceil(distance / (CELL * 0.4));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (!this.isFree(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
    }
    return true;
  }

  /**
   * A*
   */
  plan(from, to) {
    const start = this.nearestFree(this.cellOf(from.x, from.z));
    const goal = this.nearestFree(this.cellOf(to.x, to.z));
    const startIndex = start.j * SIZE + start.i;
    const goalIndex = goal.j * SIZE + goal.i;

    const g = new Float32Array(SIZE * SIZE).fill(Infinity);
    const parent = new Int32Array(SIZE * SIZE).fill(-1);
    const closed = new Uint8Array(SIZE * SIZE);

    // Binary heap of [f, index]
    const heap = [];
    const push = (f, index) => {
      heap.push([f, index]);
      let n = heap.length - 1;
      while (n > 0) {
        const p = (n - 1) >> 1;
        if (heap[p][0] <= heap[n][0]) break;
        [heap[p], heap[n]] = [heap[n], heap[p]];
        n = p;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let n = 0;
        for (;;) {
          const l = n * 2 + 1;
          const r = l + 1;
          let m = n;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === n) break;
          [heap[m], heap[n]] = [heap[n], heap[m]];
          n = m;
        }
      }
      return top;
    };

    const heuristic = (i, j) => {
      const di = Math.abs(i - goal.i);
      const dj = Math.abs(j - goal.j);
      return Math.max(di, dj) + 0.4142 * Math.min(di, dj);
    };

    g[startIndex] = 0;
    push(heuristic(start.i, start.j), startIndex);

    let found = false;
    while (heap.length) {
      const [, index] = pop();
      if (closed[index]) continue;
      closed[index] = 1;
      if (index === goalIndex) {
        found = true;
        break;
      }

      const ci = index % SIZE;
      const cj = (index - ci) / SIZE;

      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = ci + di;
          const nj = cj + dj;
          if (ni < 0 || nj < 0 || ni >= SIZE || nj >= SIZE) continue;
          const next = nj * SIZE + ni;
          if (this.grid[next] || closed[next]) continue;
          // No cutting corners between two blocked cells
          if (di && dj && (this.grid[cj * SIZE + ni] || this.grid[nj * SIZE + ci])) continue;

          const cost = g[index] + (di && dj ? 1.4142 : 1);
          if (cost < g[next]) {
            g[next] = cost;
            parent[next] = index;
            push(cost + heuristic(ni, nj), next);
          }
        }
      }
    }

    if (!found) return [from, to];

    // Walk back from the goal
    const cells = [];
    for (let index = goalIndex; index !== -1; index = parent[index]) cells.push(index);
    cells.reverse();

    const raw = cells.map((index) => {
      const i = index % SIZE;
      const j = (index - i) / SIZE;
      return { x: -HALF + (i + 0.5) * CELL, z: -HALF + (j + 0.5) * CELL };
    });
    raw[0] = { x: from.x, z: from.z };
    if (this.isFree(to.x, to.z)) raw[raw.length - 1] = { x: to.x, z: to.z };

    // String pulling: keep only the corners that are actually needed
    const path = [raw[0]];
    let anchor = 0;
    while (anchor < raw.length - 1) {
      let next = raw.length - 1;
      while (next > anchor + 1 && !this.lineOfSight(raw[anchor], raw[next])) next--;
      path.push(raw[next]);
      anchor = next;
    }

    return path;
  }

  /**
   * Engage / disengage
   */
  goTo(point, goalId = null) {
    const boat = this.world.boat;
    if (!boat) return;

    this.path = this.plan({ x: boat.x, z: boat.z }, point);
    this.progress = 0;
    this.goalId = goalId;
    this.active = true;
    this.layDots();
    this.trigger("start");
  }

  cancel(reason = "cancel") {
    if (!this.active) return;
    this.active = false;
    this.command.throttle = 0;
    this.command.steer = 0;
    this.dots.count = 0;
    this.trigger(reason);
  }

  trigger(name) {
    if (this.onChange) this.onChange(name, this.goalId);
  }

  /**
   * Pure pursuit
   */
  update(dt) {
    if (!this.active) return;

    const boat = this.world.boat;
    const path = this.path;
    const goal = path[path.length - 1];
    const toGoal = Math.hypot(goal.x - boat.x, goal.z - boat.z);

    if (toGoal < 3) {
      this.cancel("arrived");
      return;
    }

    // Advance along the path while the next corner is within reach
    while (
      this.progress < path.length - 2 &&
      Math.hypot(path[this.progress + 1].x - boat.x, path[this.progress + 1].z - boat.z) < LOOKAHEAD
    ) {
      this.progress++;
    }

    // Carrot: the point on the current segment LOOKAHEAD ahead of the boat
    const a = path[this.progress];
    const b = path[this.progress + 1];
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const length = Math.hypot(ex, ez) || 1;
    const along = clamp(((boat.x - a.x) * ex + (boat.z - a.z) * ez) / length + LOOKAHEAD, 0, length);
    const carrotX = a.x + (ex / length) * along;
    const carrotZ = a.z + (ez / length) * along;

    const desired = Math.atan2(-(carrotZ - boat.z), carrotX - boat.x);
    const error = wrapAngle(desired - boat.heading);

    // Positive steer turns right, which decreases the heading
    this.command.steer = clamp(-error * 1.8, -1, 1);

    // Ease off for sharp turns and on arrival
    let throttle = Math.abs(error) > 1.2 ? 0.45 : 1;
    throttle *= clamp(toGoal / 22, 0.3, 1);
    this.command.throttle = throttle;

    this.updateDots();
  }

  /**
   * The planned route, drawn as dots riding the waves
   */
  setDots() {
    const geometry = new THREE.CircleGeometry(0.2, 6).rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({ color: "#ffc93c", depthWrite: false, fog: false });
    this.dots = new THREE.InstancedMesh(geometry, material, MAX_DOTS);
    this.dots.count = 0;
    this.dots.frustumCulled = false;
    this.dots.renderOrder = 3;
    this.dotPoints = [];
    this.world.scene.add(this.dots);
  }

  layDots() {
    this.dotPoints = [];
    let total = 0;
    for (let i = 0; i < this.path.length - 1; i++) {
      total += Math.hypot(this.path[i + 1].x - this.path[i].x, this.path[i + 1].z - this.path[i].z);
    }
    const spacing = Math.max(1.6, total / MAX_DOTS);

    let carry = 0;
    for (let i = 0; i < this.path.length - 1; i++) {
      const a = this.path[i];
      const b = this.path[i + 1];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      let d = carry;
      for (; d < length && this.dotPoints.length < MAX_DOTS; d += spacing) {
        this.dotPoints.push({ x: a.x + ((b.x - a.x) * d) / length, z: a.z + ((b.z - a.z) * d) / length, segment: i });
      }
      carry = d - length;
    }
  }

  updateDots() {
    const boat = this.world.boat;
    const waves = this.world.waves;
    const matrix = new THREE.Matrix4();
    let count = 0;

    // Drop the dots the boat has already passed
    while (this.dotPoints.length) {
      const dot = this.dotPoints[0];
      const near = Math.hypot(dot.x - boat.x, dot.z - boat.z) < 3.2;
      if (dot.segment < this.progress || near) this.dotPoints.shift();
      else break;
    }

    for (const dot of this.dotPoints) {
      const pulse = 1 + 0.25 * Math.sin(waves.time * 4 - count * 0.5);
      matrix.makeScale(pulse, 1, pulse);
      matrix.setPosition(dot.x, waves.height(dot.x, dot.z) + 0.12, dot.z);
      this.dots.setMatrixAt(count++, matrix);
    }

    this.dots.count = count;
    this.dots.instanceMatrix.needsUpdate = true;
  }
}
