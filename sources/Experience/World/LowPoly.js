import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const _matrix = new THREE.Matrix4();
const _position = new THREE.Vector3();
const _quaternion = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

let material = null;

/** One shared flat-shaded, vertex-coloured material for all the scenery. */
export const lowPolyMaterial = () => {
  if (!material) {
    material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  }
  return material;
};

/**
 * Tiny modelling kit: stack coloured primitives, then bake them into a single
 * mesh (one draw call per prop instead of one per box).
 *
 * Boxes, cylinders, cones and prisms are anchored at their base, so `y` is
 * "what it stands on". Rotations are applied yaw first (`ry`), then `rx`/`rz`.
 */
export default class LowPoly {
  constructor() {
    this.geometries = [];
    this.stack = [new THREE.Matrix4()];
  }

  get matrix() {
    return this.stack[this.stack.length - 1];
  }

  /** Everything added until the matching pop() is placed relative to this. */
  push(x = 0, y = 0, z = 0, ry = 0, s = 1) {
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
      new THREE.Vector3(s, s, s)
    );
    this.stack.push(this.matrix.clone().multiply(local));
    return this;
  }

  pop() {
    this.stack.pop();
    return this;
  }

  geo(source, color, x = 0, y = 0, z = 0, o = {}) {
    const geometry = source.index ? source.toNonIndexed() : source;
    for (const name of Object.keys(geometry.attributes)) {
      if (name !== "position" && name !== "normal") geometry.deleteAttribute(name);
    }

    const s = o.s ?? 1;
    _euler.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, "YXZ");
    _matrix.compose(
      _position.set(x, y, z),
      _quaternion.setFromEuler(_euler),
      _scale.set((o.sx ?? 1) * s, (o.sy ?? 1) * s, (o.sz ?? 1) * s)
    );
    geometry.applyMatrix4(_matrix.premultiply(this.matrix));

    _color.set(color);
    const count = geometry.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = _color.r;
      colors[i * 3 + 1] = _color.g;
      colors[i * 3 + 2] = _color.b;
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    this.geometries.push(geometry);
    return this;
  }

  box(w, h, d, color, x, y, z, o) {
    return this.geo(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), color, x, y, z, o);
  }

  cyl(radiusTop, radiusBottom, h, segments, color, x, y, z, o) {
    return this.geo(
      new THREE.CylinderGeometry(radiusTop, radiusBottom, h, segments).translate(0, h / 2, 0),
      color,
      x,
      y,
      z,
      o
    );
  }

  cone(radius, h, segments, color, x, y, z, o) {
    return this.geo(new THREE.ConeGeometry(radius, h, segments).translate(0, h / 2, 0), color, x, y, z, o);
  }

  /** Low-poly blob, centred on (x, y, z). */
  ball(radius, color, x, y, z, o = {}) {
    return this.geo(new THREE.IcosahedronGeometry(radius, o.detail ?? 0), color, x, y, z, o);
  }

  /** Half a ball, flat side down, standing on (x, y, z). */
  dome(radius, color, x, y, z, o = {}) {
    return this.geo(
      new THREE.SphereGeometry(radius, o.segments ?? 8, 3, 0, Math.PI * 2, 0, Math.PI / 2),
      color,
      x,
      y,
      z,
      o
    );
  }

  /** Ring lying flat, centred on (x, y, z). */
  ring(radius, tube, color, x, y, z, o = {}) {
    return this.geo(
      new THREE.TorusGeometry(radius, tube, 5, o.segments ?? 10).rotateX(Math.PI / 2),
      color,
      x,
      y,
      z,
      o
    );
  }

  /** Round bar from point `a` to point `b` ([x, y, z]), `r0` thick at a and `r1` at b. */
  beam(a, b, r0, r1, segments, color) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const length = Math.hypot(dx, dy, dz);
    return this.cyl(r1, r0, length, segments, color, a[0], a[1], a[2], {
      rx: Math.acos(dy / length),
      ry: Math.atan2(dx, dz),
    });
  }

  /** Gable roof: triangular prism, ridge running along Z. */
  prism(w, h, d, color, x, y, z, o) {
    const geometry = new THREE.CylinderGeometry(1, 1, d, 3)
      .rotateX(-Math.PI / 2)
      .scale(w / 1.7321, h / 1.5, 1)
      .translate(0, h / 3, 0);
    return this.geo(geometry, color, x, y, z, o);
  }

  build({ castShadow = true, receiveShadow = true } = {}) {
    const geometry = mergeGeometries(this.geometries);
    geometry.computeVertexNormals();
    for (const g of this.geometries) g.dispose();
    this.geometries = [];

    const mesh = new THREE.Mesh(geometry, lowPolyMaterial());
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    return mesh;
  }
}
