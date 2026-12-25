/* ==========================================================
   The world — an endless brick-built road through a village.
   The scooter stays at the origin; the world streams past
   towards -x. Recycled chunks keep it endless.
   ========================================================== */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  plastic, rubber, chrome, mesh, merge, brickGeo, roundBrickGeo, studGeo, Batcher, M, canvasTexture, rng, cached,
} from "./lego.js";
import { Milestones } from "./milestones.js";

/* road layout (z) */
export const ROAD = { near: 2.6, far: -7.6, center: -2.5 };
const CURB_W = 0.8;
const WALK_W = 3.2;
const CHUNK = 28;
const N_CHUNKS = 10;
const X_MIN = -215;                       // recycle beyond this
const SPAN = CHUNK * N_CHUNKS;

const PAL = {
  grass: "#58AB41", grassDark: "#3E8E35",
  leaf: ["#237841", "#2E8B47", "#4B9F4A"], leafLight: "#7DBB42",
  trunk: "#6B4226",
  walls: ["#F4F4F4", "#E4CD9E", "#F8D9A8", "#A5CDE8", "#F6B9B1", "#FFF1A8"],
  roofs: ["#B40000", "#2C2C30", "#1E5AA8", "#7B2E1F", "#0A7A3E"],
  flowers: ["#E3000B", "#FFD500", "#FFFFFF", "#FF7EB6", "#0057A8", "#B18CFF", "#FF8A1F"],
};

/* ---------- textures ---------- */
function asphaltTex() {
  const t = canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#4b4e55"; ctx.fillRect(0, 0, w, h);
    const r = rng(11);
    for (let i = 0; i < 9000; i++) {
      const v = 60 + r() * 50;
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},${0.25 + r() * 0.4})`;
      ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
    // faint plate seams every 8 studs (Lego road plates)
    ctx.strokeStyle = "rgba(20,22,26,.55)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 1); ctx.lineTo(w, 1); ctx.moveTo(1, 0); ctx.lineTo(1, h); ctx.stroke();
  }, { repeat: true });
  return t;
}

function studTex() {
  // top-down stud pattern for far ground (bump + colour)
  return canvasTexture(64, 64, (ctx, w, h) => {
    ctx.fillStyle = PAL.grass; ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(28, 28, 2, 32, 32, 20);
    g.addColorStop(0, "#7cc865"); g.addColorStop(0.75, "#5fb348"); g.addColorStop(1, "#3f8f34");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(32, 32, 19, 0, Math.PI * 2); ctx.fill();
  }, { repeat: true });
}

function brickWallTex(color) {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, w, h);
    const rowH = h / 4, brickW = w / 2;
    for (let r = 0; r < 4; r++) {
      const y = r * rowH;
      ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.fillRect(0, y + 1, w, 3);
      ctx.fillStyle = "rgba(0,0,0,.16)"; ctx.fillRect(0, y + rowH - 4, w, 4);
      const off = r % 2 ? brickW / 2 : 0;
      for (let x = -brickW + off; x < w; x += brickW) {
        ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(x, y, 3, rowH);
      }
    }
  }, { repeat: true });
}

function roofTex(color) {
  return canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) {
      ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.fillRect(0, y, w, 2);
      ctx.fillStyle = "rgba(255,255,255,.1)"; ctx.fillRect(0, y + 2, w, 1);
    }
  }, { repeat: true });
}

/* ---------- props (built into a Batcher) ---------- */
function addTreeRound(B, x, z, r, s = 1) {
  const trunk = plastic(PAL.trunk);
  for (let i = 0; i < 3; i++) B.add(roundBrickGeo(0.48, 1.2, false), trunk, M(x, i * 1.2 * s, z, 0, 0, 0, s));
  const g1 = plastic(PAL.leaf[Math.floor(r() * 3)]);
  const g2 = plastic(PAL.leaf[Math.floor(r() * 3)]);
  const y0 = 3.4 * s;
  B.add(brickGeo(4, 4, 1.2), g1, M(x, y0, z, 0, 0, 0, s));
  B.add(brickGeo(6, 6, 1.2, false), g2, M(x, y0 + 1.2 * s, z, 0, r() * 0.3, 0, s));
  B.add(brickGeo(6, 4, 1.2, false), g1, M(x, y0 + 2.4 * s, z, 0, Math.PI / 2, 0, s));
  B.add(brickGeo(4, 4, 1.2), g2, M(x, y0 + 3.6 * s, z, 0, 0, 0, s));
  B.add(brickGeo(2, 2, 1.2), g1, M(x, y0 + 4.8 * s, z, 0, 0, 0, s));
  // a few red apples
  const apple = plastic("#E3000B");
  for (let i = 0; i < 4; i++) {
    const a = r() * Math.PI * 2;
    B.add(new THREE.SphereGeometry(0.32, 12, 10), apple, M(x + Math.cos(a) * 3.05 * s, y0 + (1.6 + r() * 2) * s, z + Math.sin(a) * 3.05 * s, 0, 0, 0, s));
  }
}

function addTreePine(B, x, z, r, s = 1) {
  B.add(roundBrickGeo(0.48, 1.6, false), plastic(PAL.trunk), M(x, 0, z, 0, 0, 0, s));
  const g = plastic(PAL.leaf[Math.floor(r() * 2)]);
  const tiers = [[3.0, 2.6], [2.4, 2.4], [1.8, 2.2], [1.15, 2.0]];
  let y = 1.3;
  tiers.forEach(([rad, h], i) => {
    const cone = cached(`cone:${rad}:${h}`, () => new THREE.CylinderGeometry(0.25, rad, h, 14, 1).translate(0, h / 2, 0));
    B.add(cone, g, M(x, y * s, z, 0, i * 0.4, 0, s));
    y += h * 0.62;
  });
  B.add(studGeo(), g, M(x, y * s + 0.35 * s, z, 0, 0, 0, s * 1.2));
}

function addBush(B, x, z, r) {
  const g = plastic(r() < 0.5 ? PAL.leaf[2] : PAL.leafLight);
  B.add(brickGeo(3, 2, 1.2), g, M(x, 0, z, 0, r() * 0.4, 0));
  B.add(brickGeo(2, 2, 1.2), g, M(x + (r() - 0.5), 1.2, z, 0, r(), 0));
  if (r() < 0.5) B.add(new THREE.SphereGeometry(0.28, 10, 8), plastic(PAL.flowers[Math.floor(r() * 7)]), M(x + 0.6, 1.5, z + 0.9));
}

function addFlower(B, x, z, r) {
  const stem = plastic("#2f8a37");
  B.add(cached("stem", () => new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6).translate(0, 0.45, 0)), stem, M(x, 0, z));
  B.add(cached("leaf", () => new THREE.SphereGeometry(0.22, 8, 6).scale(1.4, 0.25, 0.7)), plastic("#3fae45"), M(x + 0.2, 0.35, z, 0, r() * 6, 0.3));
  const petal = plastic(PAL.flowers[Math.floor(r() * PAL.flowers.length)]);
  const head = cached("petals", () => {
    const parts = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      parts.push(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 12).translate(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2));
    }
    return merge(parts);
  });
  B.add(head, petal, M(x, 0.92, z, 0, r() * 6, 0));
  B.add(cached("fc", () => new THREE.CylinderGeometry(0.12, 0.12, 0.14, 12)), plastic("#FFD500"), M(x, 0.96, z));
}

function addLamp(B, x, z, facing) {
  const pole = plastic("#2C2E33", { roughness: 0.4 });
  B.add(brickGeo(2, 2, 0.4), plastic("#6C6E68"), M(x, 0, z));
  B.add(cached("pole", () => new THREE.CylinderGeometry(0.17, 0.2, 7.2, 14).translate(0, 3.6, 0)), pole, M(x, 0.4, z));
  for (let i = 1; i < 4; i++) B.add(cached("ring", () => new THREE.TorusGeometry(0.21, 0.05, 6, 16).rotateX(Math.PI / 2)), pole, M(x, 0.4 + i * 1.8, z));
  const arm = cached("arm", () => new THREE.CylinderGeometry(0.1, 0.1, 1.8, 8).rotateX(Math.PI / 2).translate(0, 0, 0.9));
  B.add(arm, pole, M(x, 7.5, z, 0, facing < 0 ? Math.PI : 0, 0));
  B.add(cached("lamphead", () => new RoundedBoxGeometry(0.9, 0.35, 0.6, 2, 0.12)), pole, M(x, 7.45, z + 1.7 * facing));
  B.add(cached("lampglass", () => new THREE.BoxGeometry(0.7, 0.06, 0.42)), plastic("#FFF6D0", { emissive: "#fff1b0", emissiveIntensity: 0.4 }), M(x, 7.25, z + 1.7 * facing));
}

function addFence(B, x0, x1, z) {
  const white = plastic("#F4F4F4");
  for (let x = x0; x < x1; x += 4) {
    B.add(brickGeo(1, 1, 1.6), white, M(x, 0, z));
    B.add(cached("rail", () => new RoundedBoxGeometry(4, 0.22, 0.2, 1, 0.06)), white, M(x + 2, 0.55, z));
    B.add(cached("rail", () => new RoundedBoxGeometry(4, 0.22, 0.2, 1, 0.06)), white, M(x + 2, 1.15, z));
    for (let p = 1; p < 4; p++) B.add(cached("picket", () => new RoundedBoxGeometry(0.35, 1.5, 0.12, 1, 0.05).translate(0, 0.75, 0)), white, M(x + p, 0, z));
  }
}

const houseMats = new Map();
function addHouse(B, x, z, r) {
  const wallColor = PAL.walls[Math.floor(r() * PAL.walls.length)];
  const roofColor = PAL.roofs[Math.floor(r() * PAL.roofs.length)];
  const W = 6 + Math.floor(r() * 3) * 2, D = 6, H = 1.2 * (3 + Math.floor(r() * 2));
  if (!houseMats.has(wallColor)) houseMats.set(wallColor, plastic("#ffffff", { map: brickWallTex(wallColor), roughness: 0.4 }));
  if (!houseMats.has(roofColor)) houseMats.set(roofColor, plastic("#ffffff", { map: roofTex(roofColor), roughness: 0.4 }));
  const wallMat = houseMats.get(wallColor), roofMat = houseMats.get(roofColor);

  // walls: box with UVs scaled so 1 texture tile = 2 studs × 4 bricks
  const walls = new THREE.BoxGeometry(W, H, D).translate(0, H / 2, 0);
  const uv = walls.attributes.uv, n = walls.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const isX = Math.abs(n.getX(i)) > 0.5, isY = Math.abs(n.getY(i)) > 0.5;
    const su = isX ? D / 2 : W / 2, sv = isY ? D / 2 : H / 4.8;
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
  B.add(walls, wallMat, M(x, 0.4, z));
  B.add(brickGeo(W + 2, D + 2, 0.4, false), plastic("#9BA19D"), M(x, 0, z));

  // roof: prism along x
  const rh = 2.6;
  const tri = new THREE.Shape();
  tri.moveTo(-D / 2 - 0.6, 0); tri.lineTo(0, rh); tri.lineTo(D / 2 + 0.6, 0); tri.closePath();
  const roof = new THREE.ExtrudeGeometry(tri, { depth: W + 0.8, bevelEnabled: false });
  roof.translate(0, 0, -(W + 0.8) / 2);
  roof.rotateY(Math.PI / 2);
  B.add(roof, roofMat, M(x, H + 0.4, z));
  // studded ridge
  for (let i = 0; i < W; i++) B.add(brickGeo(1, 1, 0.4), plastic(roofColor), M(x - W / 2 + 0.5 + i, H + 0.4 + rh - 0.25, z));
  // chimney
  B.add(brickGeo(1, 1, 2.4), plastic("#9C3B26"), M(x + W / 4, H + 0.4 + 0.8, z - 1));

  // windows + door on the road side
  const frame = plastic("#F4F4F4");
  const glass = plastic("#9fd0ff", { roughness: 0.05, clearcoat: 1, metalness: 0.1, transmission: 0.3 });
  const front = z + D / 2;
  const doorX = x + (r() < 0.5 ? -1 : 1) * (W / 2 - 1.6);
  B.add(new RoundedBoxGeometry(1.4, 2.6, 0.2, 1, 0.05), frame, M(doorX, 0.4 + 1.3, front + 0.05));
  B.add(new RoundedBoxGeometry(1.1, 2.4, 0.2, 1, 0.04), plastic(PAL.roofs[Math.floor(r() * 3)]), M(doorX, 0.4 + 1.25, front + 0.1));
  B.add(new THREE.SphereGeometry(0.08, 8, 6), chrome("#e2c04a"), M(doorX + 0.35, 1.7, front + 0.22));
  const winY = 0.4 + H * 0.58;
  for (let wx = x - W / 2 + 1.4; wx < x + W / 2 - 1; wx += 2.6) {
    if (Math.abs(wx - doorX) < 1.4) continue;
    B.add(new RoundedBoxGeometry(1.6, 1.6, 0.2, 1, 0.05), frame, M(wx, winY, front + 0.05));
    B.add(new THREE.BoxGeometry(1.25, 1.25, 0.1), glass, M(wx, winY, front + 0.1));
    B.add(new THREE.BoxGeometry(0.08, 1.3, 0.12), frame, M(wx, winY, front + 0.14));
    B.add(new THREE.BoxGeometry(1.3, 0.08, 0.12), frame, M(wx, winY, front + 0.14));
    B.add(brickGeo(2, 1, 0.4), plastic(PAL.leaf[1]), M(wx, winY - 1.0, front + 0.4));
    B.add(new THREE.SphereGeometry(0.2, 8, 6), plastic(PAL.flowers[Math.floor(r() * 7)]), M(wx - 0.4, winY - 0.45, front + 0.45));
    B.add(new THREE.SphereGeometry(0.2, 8, 6), plastic(PAL.flowers[Math.floor(r() * 7)]), M(wx + 0.4, winY - 0.45, front + 0.45));
  }
}

/* ---------- stud bands (instanced, per chunk) ---------- */
function studBand(z0, z1, color) {
  // stud centres on integer + 0.5 so they line up with the ground texture's studs
  const zs = [];
  for (let z = Math.ceil(Math.min(z0, z1) - 0.5) + 0.5; z + 0.35 < Math.max(z0, z1); z += 1) {
    if (z - 0.35 > Math.min(z0, z1)) zs.push(z);
  }
  const cols = CHUNK;
  const im = new THREE.InstancedMesh(studGeo(12), plastic(color, { roughness: 0.35 }), cols * zs.length);
  im.receiveShadow = true;
  im.castShadow = false;
  let k = 0;
  const m = new THREE.Matrix4();
  for (let i = 0; i < cols; i++)
    for (const z of zs) {
      m.makeTranslation(i + 0.5, 0, z);
      im.setMatrixAt(k++, m);
    }
  return im;
}

/* ---------- a chunk's static road furniture (same in every chunk) ---------- */
function buildRoadFurniture(group) {
  const B = new Batcher();
  const curb = plastic("#A0A5A9");
  const walk = plastic("#C9CCCB", { roughness: 0.5 });
  const white = plastic("#F4F4F4", { roughness: 0.4 });
  for (let x = 0; x < CHUNK; x += 4) {
    // curbs: studded 1×4 plates
    B.add(brickGeo(4, 1, 0.4), curb, M(x + 2, 0, ROAD.near + CURB_W / 2, 0, 0, 0, 1, 1, CURB_W));
    B.add(brickGeo(4, 1, 0.4), curb, M(x + 2, 0, ROAD.far - CURB_W / 2, 0, 0, 0, 1, 1, CURB_W));
  }
  // sidewalk tiles (smooth 2×2 tiles with seams)
  for (let x = 0; x < CHUNK; x += 2) {
    for (let j = 0; j < WALK_W; j += 2) {
      B.add(cached("tile2", () => new RoundedBoxGeometry(1.96, 0.3, 1.96, 1, 0.04).translate(0, 0.15, 0)), walk,
        M(x + 1, 0, ROAD.near + CURB_W + j + 1));
      B.add(cached("tile2", () => null), walk, M(x + 1, 0, ROAD.far - CURB_W - j - 1));
    }
  }
  // centre dashes (white 1×4 tiles) + continuous edge lines
  for (let x = 1; x < CHUNK; x += 7) {
    B.add(cached("dash", () => new RoundedBoxGeometry(3.6, 0.06, 0.34, 1, 0.02).translate(0, 0.03, 0)), white, M(x + 1.8, 0.01, ROAD.center));
  }
  B.add(cached("edge", () => new THREE.BoxGeometry(CHUNK, 0.04, 0.22).translate(CHUNK / 2, 0.02, 0)), white, M(0, 0.01, ROAD.near - 0.45));
  B.add(cached("edge", () => null), white, M(0, 0.01, ROAD.far + 0.45));
  B.build(group, { cast: false, receive: true });

  group.add(studBand(ROAD.near + CURB_W + WALK_W, ROAD.near + CURB_W + WALK_W + 9, PAL.grass));
  group.add(studBand(ROAD.far - CURB_W - WALK_W, ROAD.far - CURB_W - WALK_W - 22, PAL.grass));
}

/* ---------- decoration variants (pooled & recycled) ---------- */
function buildDecor(seed) {
  const g = new THREE.Group();
  const r = rng(seed);
  const B = new Batcher();
  const farEdge = ROAD.far - CURB_W - WALK_W;     // start of far grass
  const nearEdge = ROAD.near + CURB_W + WALK_W;   // start of near grass

  // far side: houses or trees
  const kind = r();
  if (kind < 0.55) {
    addHouse(B, 8 + r() * 12, farEdge - 7 - r() * 3, r);
    addTreeRound(B, 1.5 + r() * 2, farEdge - 4 - r() * 4, r, 0.8 + r() * 0.3);
    if (r() < 0.6) addTreePine(B, 24 + r() * 3, farEdge - 6 - r() * 6, r, 0.8 + r() * 0.3);
  } else {
    for (let i = 0; i < 4; i++) {
      const x = 2 + i * 6.5 + r() * 2.5, z = farEdge - 3 - r() * 12;
      (r() < 0.55 ? addTreeRound : addTreePine)(B, x, z, r, 0.75 + r() * 0.45);
    }
  }
  // back row: tall pines to fill the horizon
  for (let i = 0; i < 3; i++) addTreePine(B, r() * CHUNK, farEdge - 17 - r() * 6, r, 1 + r() * 0.5);
  if (r() < 0.55) addFence(B, 0, CHUNK, farEdge - 1.2);
  for (let i = 0; i < 3; i++) addBush(B, r() * CHUNK, farEdge - 1.5 - r() * 2, r);
  for (let i = 0; i < 10; i++) addFlower(B, r() * CHUNK, farEdge - 0.6 - r() * 6, r);

  // street lamp on the far sidewalk
  addLamp(B, 6 + r() * 14, ROAD.far - CURB_W - 0.9, 1);

  // near side (between camera and road): keep it low
  for (let i = 0; i < 9; i++) addFlower(B, r() * CHUNK, nearEdge + 0.5 + r() * 4, r);
  if (r() < 0.6) addBush(B, r() * CHUNK, nearEdge + 1.2 + r() * 1.2, r);

  B.build(g, { cast: true, receive: true });
  return g;
}

/* ---------- distant brick hills (long, slow parallax) ---------- */
function buildHills(color, z, height, seed, width = 140) {
  const g = new THREE.Group();
  const r = rng(seed);
  const steps = [];
  let h = height * 0.5;
  for (let x = 0; x < width; x += 2) {
    h += (r() - 0.5) * 1.8 + Math.sin(x * 0.06 + seed) * 0.5;
    h = Math.max(height * 0.2, Math.min(height, h));
    steps.push(Math.round(h / 1.2) * 1.2);
  }
  const B = new Batcher();
  const mat = plastic(color, { roughness: 0.6, clearcoat: 0 });
  steps.forEach((sh, i) => {
    B.add(cached(`hill:${sh}`, () => new THREE.BoxGeometry(2.02, sh, 12).translate(0, sh / 2, 0)), mat, M(i * 2 + 1, 0, z));
    B.add(studGeo(10), mat, M(i * 2 + 0.5, sh, z + 5.5, 0, 0, 0, 1.6));
    B.add(studGeo(10), mat, M(i * 2 + 1.5, sh, z + 5.5, 0, 0, 0, 1.6));
  });
  B.build(g, { cast: false, receive: false });
  return g;
}

function buildCloud(r) {
  const g = new THREE.Group();
  const B = new Batcher();
  const white = plastic("#ffffff", { roughness: 0.5, clearcoat: 0, emissive: "#eaf4ff", emissiveIntensity: 0.25 });
  const rows = [
    [4, 0], [8, 1], [12, 2], [10, 3],
  ].slice(0, 2 + Math.floor(r() * 3));
  rows.forEach(([w], i) => {
    const ww = Math.max(4, w - Math.floor(r() * 3));
    B.add(brickGeo(ww, 4, 1.2, i === rows.length - 1), white, M((r() - 0.5) * 3, -i * 1.2, 0));
  });
  B.build(g, { cast: false, receive: false });
  return g;
}

/* ---------- sky dome ---------- */
function buildSky() {
  const geo = new THREE.SphereGeometry(900, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color("#2a84dc") },
      mid: { value: new THREE.Color("#6fb5f2") },
      horizon: { value: new THREE.Color("#d8f0ff") },
      sunDir: { value: new THREE.Vector3(0.4, 0.35, -0.85).normalize() },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 sunDir; varying vec3 vDir;
      void main(){
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.18, h));
        c = mix(c, top, smoothstep(0.18, 0.7, h));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        c += vec3(1.0,0.95,0.8) * (pow(s, 900.0) * 3.0 + pow(s, 24.0) * 0.28);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  // colours above are authored in sRGB; convert uniforms to linear
  for (const k of ["top", "mid", "horizon"]) mat.uniforms[k].value.convertSRGBToLinear();
  return new THREE.Mesh(geo, mat);
}

/* ========================================================== */
export class World {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.dist = 0;

    // sky
    this.sky = buildSky();
    scene.add(this.sky);

    // static ground: far grass with stud texture (scrolls)
    this.groundTex = studTex();
    this.groundTex.repeat.set(1600, 1600);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: this.groundTex, roughness: 0.75 }));
    ground.position.y = -0.002;
    ground.receiveShadow = true;
    scene.add(ground);

    // road surface
    this.roadTex = asphaltTex();
    const roadW = ROAD.near - ROAD.far;
    this.roadTex.repeat.set(1200 / 8, roadW / 8);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(1200, roadW).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: this.roadTex, roughness: 0.85, color: "#ffffff" }));
    road.position.set(0, 0.004, (ROAD.near + ROAD.far) / 2);
    road.receiveShadow = true;
    scene.add(road);
    // sidewalk base slabs under the tiles (static)
    const slabMat = plastic("#9FA3A3", { roughness: 0.6 });
    for (const zc of [ROAD.near + (CURB_W + WALK_W) / 2, ROAD.far - (CURB_W + WALK_W) / 2]) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(1200, 0.04, CURB_W + WALK_W), slabMat);
      slab.position.set(0, 0.02, zc);
      slab.receiveShadow = true;
      scene.add(slab);
    }

    // year milestones on the far footpath, angled towards the camera
    // (set back from the kerb so they clear the street lamps' poles)
    this.milestones = new Milestones(scene, ROAD.far - CURB_W - 2.6, 0.25);

    // chunks
    this.furnitureProto = new THREE.Group();
    buildRoadFurniture(this.furnitureProto);
    this.pool = [];
    for (let i = 0; i < 16; i++) this.pool.push(buildDecor(1000 + i * 37));
    this.free = this.pool.slice();
    this.chunks = [];
    for (let i = 0; i < N_CHUNKS; i++) {
      const c = new THREE.Group();
      const furn = this.furnitureProto.clone();
      c.add(furn);
      c.userData.x0 = X_MIN + i * CHUNK;
      this.attachDecor(c);
      this.group.add(c);
      this.chunks.push(c);
    }

    // hills + mountains (parallax layers)
    this.layers = [];
    const addLayer = (color, z, height, factor, seed) => {
      const W = 140, n = 6;
      const items = [];
      for (let i = 0; i < n; i++) {
        const h = buildHills(color, 0, height, seed + i, W);
        h.position.set(-W * 3 + i * W, 0, z);
        h.userData.x0 = -W * 3 + i * W;
        scene.add(h);
        items.push(h);
      }
      this.layers.push({ items, factor, W, n });
    };
    addLayer("#8FCB7A", -95, 9, 0.45, 3);
    addLayer("#9FC7A8", -150, 18, 0.25, 9);
    addLayer("#AFC6D6", -230, 34, 0.12, 21);

    // clouds
    this.clouds = [];
    const cr = rng(77);
    for (let i = 0; i < 12; i++) {
      const c = buildCloud(cr);
      const s = 1.6 + cr() * 1.6;
      c.scale.setScalar(s);
      c.position.set(-400 + cr() * 700, 34 + cr() * 40, -170 - cr() * 160);
      c.userData.speed = 0.4 + cr() * 0.5;
      scene.add(c);
      this.clouds.push(c);
    }
  }

  attachDecor(chunk) {
    if (chunk.userData.decor) {
      chunk.remove(chunk.userData.decor);
      this.free.push(chunk.userData.decor);
    }
    const i = Math.floor(Math.random() * this.free.length);
    const d = this.free.splice(i, 1)[0];
    chunk.add(d);
    chunk.userData.decor = d;
  }

  update(dt, speed, camera) {
    this.dist += speed * dt;
    const d = this.dist;

    for (const c of this.chunks) {
      let x = c.userData.x0 - d;
      if (x < X_MIN) {               // driving forward: wrap to the front
        c.userData.x0 += SPAN;
        x += SPAN;
        this.attachDecor(c);
      } else if (x >= X_MIN + SPAN) { // reversing: wrap to the back
        c.userData.x0 -= SPAN;
        x -= SPAN;
        this.attachDecor(c);
      }
      c.position.x = x;
    }

    this.milestones.update(d);

    this.roadTex.offset.x = (d / 8) % 1;
    this.groundTex.offset.x = d % 1;

    for (const L of this.layers) {
      for (const h of L.items) {
        let x = h.userData.x0 - d * L.factor;
        const total = L.W * L.n;
        x = ((x + L.W * 3) % total + total) % total - L.W * 3;
        h.position.x = x;
      }
    }
    for (const c of this.clouds) {
      c.position.x -= (speed * 0.04 + c.userData.speed) * dt;
      if (c.position.x < -450) c.position.x += 800;
      else if (c.position.x > 350) c.position.x -= 800;
    }
    if (camera) this.sky.position.copy(camera.position);
  }
}
