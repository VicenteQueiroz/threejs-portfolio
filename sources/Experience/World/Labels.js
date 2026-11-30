import * as THREE from "three";

const FONT = '"Avenir Next", "Segoe UI", "Helvetica Neue", Arial, "Noto Sans", sans-serif';

/**
 * Text drawn on a canvas and used as a texture. Returns the texture and the
 * aspect ratio of the canvas so callers can size their plane.
 */
export const makeTextTexture = (
  text,
  { size = 120, color = "#ffffff", background = null, weight = 800, padding = 0.45, spacing = 0.04, border = null } = {}
) => {
  const lines = String(text).split("\n");
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const font = `${weight} ${size}px ${FONT}`;

  const setup = () => {
    context.font = font;
    context.textAlign = "center";
    context.textBaseline = "middle";
    if ("letterSpacing" in context) context.letterSpacing = `${size * spacing}px`;
  };

  setup();
  const textWidth = Math.max(...lines.map((line) => context.measureText(line).width));
  const lineHeight = size * 1.2;

  canvas.width = Math.ceil(textWidth + size * padding * 2);
  canvas.height = Math.ceil(lineHeight * lines.length + size * padding * 1.2);

  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (border) {
    const inset = size * 0.1;
    context.strokeStyle = border;
    context.lineWidth = size * 0.07;
    context.strokeRect(inset, inset, canvas.width - inset * 2, canvas.height - inset * 2);
  }

  setup();
  context.fillStyle = color;
  lines.forEach((line, i) => {
    const y = canvas.height / 2 + (i - (lines.length - 1) / 2) * lineHeight;
    context.fillText(line, canvas.width / 2, y + size * 0.04);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  return { texture, aspect: canvas.width / canvas.height };
};

/** Square stencil for the side of a crate: the text shrinks to fit. */
export const makeCrateTexture = (text, { color = "#0f2e44", background = "#e9c58f", border = "#8a5a3c" } = {}) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d");

  context.fillStyle = background;
  context.fillRect(0, 0, 256, 256);
  context.strokeStyle = border;
  context.lineWidth = 14;
  context.strokeRect(7, 7, 242, 242);

  let size = 104;
  context.textAlign = "center";
  context.textBaseline = "middle";
  do {
    context.font = `800 ${size}px ${FONT}`;
    size -= 4;
  } while (context.measureText(text).width > 212 && size > 16);

  context.fillStyle = color;
  context.fillText(text, 128, 132);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

/** A lit, single-sided plane with text on it. `height` is in world units. */
export const makeLabel = (text, height, options = {}) => {
  const { texture, aspect } = makeTextTexture(text, options);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(height * aspect, height),
    new THREE.MeshLambertMaterial({ map: texture, transparent: !options.background })
  );
  mesh.userData.width = height * aspect;
  return mesh;
};

/**
 * Wooden signboard on two posts, leaning back so it reads from the camera.
 * Stands on y = 0 and faces +Z (the text is on both sides).
 */
export const makeSign = (text, { height = 1.5, board = "#1f4b63", color = "#fdf8ec", post = "#8a5a3c", legs = 0.9 } = {}) => {
  const group = new THREE.Group();

  const label = makeLabel(text, height, { color, background: board, border: color });
  const width = label.userData.width;

  const tilt = new THREE.Group();
  tilt.position.y = legs;
  tilt.rotation.x = -0.55;
  group.add(tilt);

  const wood = new THREE.MeshLambertMaterial({ color: post, flatShading: true });

  const back = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, height + 0.3, 0.16), wood);
  back.position.set(0, height / 2, -0.09);
  back.castShadow = true;
  tilt.add(back);

  label.position.set(0, height / 2, 0.01);
  tilt.add(label);

  // Same text on the back, for when the view is turned around
  const reverse = new THREE.Mesh(label.geometry, label.material);
  reverse.position.set(0, height / 2, -0.18);
  reverse.rotation.y = Math.PI;
  tilt.add(reverse);

  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, legs + 0.5, 0.22), wood);
    leg.position.set(side * (width / 2 - 0.4), (legs + 0.5) / 2 - 0.15, -0.12);
    leg.castShadow = true;
    group.add(leg);
  }

  group.userData.width = width;
  return group;
};
