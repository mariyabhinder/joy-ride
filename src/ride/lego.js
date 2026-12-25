/* ==========================================================
   Lego toolkit — plastic materials, studded bricks, batching
   1 unit = 1 stud pitch (8 mm). Brick = 1.2, plate = 0.4
   ========================================================== */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const STUD_R = 0.3;
export const STUD_H = 0.18;
export const PLATE = 0.4;
export const BRICK = 1.2;

/* ---------- materials ---------- */
const matCache = new Map();

/** Glossy ABS plastic */
export function plastic(color, opts = {}) {
  const key = "p" + color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.3,
      metalness: 0,
      clearcoat: 0.45,
      clearcoatRoughness: 0.28,
      ...opts,
    }));
  }
  return matCache.get(key);
}

export function rubber(color = "#1b1b1d") {
  return plastic(color, { roughness: 0.82, clearcoat: 0 });
}

export function chrome(color = "#d9dde3") {
  return plastic(color, { metalness: 1, roughness: 0.16, clearcoat: 0.6 });
}

/* ---------- geometry cache ---------- */
const geoCache = new Map();
export function cached(key, fn) {
  if (!geoCache.has(key)) geoCache.set(key, fn());
  return geoCache.get(key);
}

/** Make geometry merge-safe: non-indexed, only position/normal/uv, no groups */
export function clean(g) {
  let out = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(out.attributes)) {
    if (name !== "position" && name !== "normal" && name !== "uv") out.deleteAttribute(name);
  }
  if (!out.attributes.uv) {
    out.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(out.attributes.position.count * 2), 2));
  }
  out.clearGroups();
  return out;
}

export function merge(list) {
  return mergeGeometries(list.map(clean), false);
}

/** A single stud with a softly rounded top edge (catches highlights) */
export function studGeo(segments = 18) {
  return cached("stud" + segments, () => {
    const r = STUD_R, h = STUD_H, e = 0.035;
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(r, 0),
      new THREE.Vector2(r, h - e),
      new THREE.Vector2(r - e * 0.3, h - e * 0.3),
      new THREE.Vector2(r - e, h),
      new THREE.Vector2(0, h),
    ];
    return new THREE.LatheGeometry(pts, segments);
  });
}

export function roundedBox(w, h, d, r = 0.06, seg = 2) {
  return cached(`rb:${w}:${h}:${d}:${r}:${seg}`, () =>
    new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
}

/** Rectangular brick/plate w×d studs, height h, sitting on y=0, centred in x/z */
export function brickGeo(w, d, h = BRICK, studs = true) {
  return cached(`brick:${w}:${d}:${h}:${studs}`, () => {
    const parts = [];
    const b = new RoundedBoxGeometry(w - 0.02, h, d - 0.02, 2, Math.min(0.05, h / 4)).translate(0, h / 2, 0);
    parts.push(b);
    if (studs) {
      for (let i = 0; i < Math.round(w); i++)
        for (let j = 0; j < Math.round(d); j++)
          parts.push(studGeo().clone().translate(-w / 2 + 0.5 + i, h, -d / 2 + 0.5 + j));
    }
    return merge(parts);
  });
}

/** Round brick (1×1 or 2×2 round) with stud */
export function roundBrickGeo(r = 0.48, h = BRICK, stud = true) {
  return cached(`rbrick:${r}:${h}:${stud}`, () => {
    const parts = [new THREE.CylinderGeometry(r, r, h, 24).translate(0, h / 2, 0)];
    if (stud) parts.push(studGeo().clone().translate(0, h, 0));
    return merge(parts);
  });
}

/* ---------- matrices ---------- */
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
export function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(sx, sy, sz));
}

/* ---------- batcher: merge many static pieces per material ---------- */
export class Batcher {
  constructor() { this.map = new Map(); }
  add(geo, material, matrix) {
    let arr = this.map.get(material);
    if (!arr) { arr = []; this.map.set(material, arr); }
    const g = clean(geo.clone());
    if (matrix) g.applyMatrix4(matrix);
    arr.push(g);
    return this;
  }
  build(parent, { cast = true, receive = true } = {}) {
    for (const [mat, arr] of this.map) {
      const merged = mergeGeometries(arr, false);
      arr.forEach((g) => g.dispose());
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      parent.add(mesh);
    }
    this.map.clear();
    return parent;
  }
}

/* ---------- canvas textures ---------- */
export function canvasTexture(w, h, draw, { srgb = true, repeat = false } = {}) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/* ---------- seeded random ---------- */
export function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const mesh = (geo, mat, { cast = true, receive = true } = {}) => {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
};
