/* ==========================================================
   Minifigures — the boy and the girl from the meadow,
   rebuilt in 3D (faces ported from the SVG artwork)
   Local frame: figure faces +z, up +y, origin = hip pivot.
   ========================================================== */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { plastic, rubber, canvasTexture, mesh, merge, studGeo } from "./lego.js";

export const HEAD_R = 0.6;
export const HEAD_H = 1.0;
const TORSO_BW = 1.95, TORSO_TW = 1.42, TORSO_H = 1.5, TORSO_D = 0.95;
export const SHOULDER_Y = 0.3 + TORSO_H - 0.32;   // relative to hip pivot
export const SHOULDER_X = TORSO_TW / 2 + 0.13;
export const NECK_Y = 0.3 + TORSO_H;

/* ---------- geometry ---------- */
function headGeo() {
  const r = HEAD_R, h = HEAD_H, rr = 0.15, V = THREE.Vector2;
  const pts = [new V(0, 0)];
  for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2);
    pts.push(new V(r - rr + Math.cos(a) * rr, rr + Math.sin(a) * rr));
  }
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new V(r - rr + Math.cos(a) * rr, h - rr + Math.sin(a) * rr));
  }
  pts.push(new V(0, h));
  // phiStart = PI puts u = 0.5 (centre of the face texture) at +z
  const g = new THREE.LatheGeometry(pts, 64, Math.PI, Math.PI * 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setY(i, THREE.MathUtils.clamp(p.getY(i) / h, 0.002, 0.998));
  return g;
}

/** Trapezoid minifig torso; keeps BoxGeometry groups so face 4 (+z) can take a print */
function torsoGeo() {
  const g = new RoundedBoxGeometry(1, TORSO_H, TORSO_D, 3, 0.08);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + TORSO_H / 2) / TORSO_H;
    p.setX(i, p.getX(i) * (TORSO_BW + (TORSO_TW - TORSO_BW) * t));
  }
  g.translate(0, TORSO_H / 2 + 0.3, 0);
  return g;
}

function legGeo() {
  const upper = new RoundedBoxGeometry(0.92, 1.12, 0.98, 2, 0.07).translate(0, -0.56, 0);
  return merge([upper]);
}
function footGeo() {
  return new RoundedBoxGeometry(0.92, 0.34, 1.32, 2, 0.07).translate(0, -1.28, 0.16);
}

function armGeo(side) {
  const s = side;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.1 * s, -0.32, 0.0),
    new THREE.Vector3(0.15 * s, -0.68, 0.06),
    new THREE.Vector3(0.12 * s, -0.95, 0.24),
  ]);
  const tube = new THREE.TubeGeometry(curve, 28, 0.235, 16, false);
  // taper towards the wrist
  const p = tube.attributes.position;
  const pts = curve.getSpacedPoints(28);
  for (let i = 0; i <= 28; i++) {
    const c = pts[i], k = 1 - 0.16 * (i / 28);
    for (let j = 0; j <= 16; j++) {
      const idx = i * 17 + j;
      p.setXYZ(idx,
        c.x + (p.getX(idx) - c.x) * k,
        c.y + (p.getY(idx) - c.y) * k,
        c.z + (p.getZ(idx) - c.z) * k);
    }
  }
  tube.computeVertexNormals();
  const cap = new THREE.SphereGeometry(0.235, 16, 12);
  const endCap = new THREE.SphereGeometry(0.235 * 0.84, 14, 10).translate(0.12 * s, -0.95, 0.24);
  return { geo: merge([tube, cap, endCap]), end: new THREE.Vector3(0.12 * s, -1.0, 0.3) };
}

function handGeo() {
  const wrist = new THREE.CylinderGeometry(0.11, 0.11, 0.2, 12).translate(0, 0.08, 0);
  const torus = new THREE.TorusGeometry(0.17, 0.075, 12, 24, Math.PI * 1.45);
  torus.rotateZ(-0.475 * Math.PI);
  torus.rotateY(Math.PI / 2);
  torus.translate(0, -0.2, 0.02);
  return merge([wrist, torus]);
}

/* ---------- faces (ported from the SVG paths) ---------- */
function faceCanvas(skin, svgTop, svgH, draw) {
  return canvasTexture(1024, 272, (ctx, w, h) => {
    ctx.fillStyle = skin;
    ctx.fillRect(0, 0, w, h);
    const k = h / svgH;
    ctx.setTransform(k, 0, 0, k, w / 2 - 110 * k, -svgTop * k);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    draw(ctx);
  });
}
const stroke = (ctx, d, color, width) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(new Path2D(d)); };
const fill = (ctx, d, color) => { ctx.fillStyle = color; ctx.fill(new Path2D(d)); };
const disc = (ctx, x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };

function boyFace(closed) {
  return faceCanvas("#FFCD1C", 40, 78, (ctx) => {
    stroke(ctx, "M87 76 Q95 71 103 76", "#3B2416", 3.2);
    stroke(ctx, "M117 76 Q125 71 133 76", "#3B2416", 3.2);
    if (closed) {
      stroke(ctx, "M90 89 Q95 92 100 89", "#161616", 2.6);
      stroke(ctx, "M120 89 Q125 92 130 89", "#161616", 2.6);
    } else {
      disc(ctx, 95, 88, 5.2, "#161616");
      disc(ctx, 125, 88, 5.2, "#161616");
      disc(ctx, 96.8, 86.2, 1.7, "#fff");
      disc(ctx, 126.8, 86.2, 1.7, "#fff");
    }
    stroke(ctx, "M99 100 Q110 109 121 100", "#161616", 3);
  });
}

function girlFace(closed) {
  return faceCanvas("#F6CBA6", 44, 76, (ctx) => {
    stroke(ctx, "M87 70 Q94 66 101 70", "#5B331F", 2.4);
    stroke(ctx, "M119 70 Q126 66 133 70", "#5B331F", 2.4);
    if (closed) {
      stroke(ctx, "M89 86 Q95 90 101 86", "#3A1E12", 2.4);
      stroke(ctx, "M119 86 Q125 90 131 86", "#3A1E12", 2.4);
      stroke(ctx, "M89.4 86 L86 84 M130.6 86 L134 84", "#1b120e", 1.6);
    } else {
      for (const x of [95, 125]) {
        ctx.fillStyle = "#3A1E12";
        ctx.beginPath(); ctx.ellipse(x, 85, 5.6, 6.4, 0, 0, Math.PI * 2); ctx.fill();
        disc(ctx, x, 85.6, 3.4, "#6B3B22");
        disc(ctx, x + 2, 82.6, 1.9, "#fff");
        disc(ctx, x - 1.6, 87.8, 0.9, "#fff");
      }
      stroke(ctx, "M89.4 81 L86 78.6 M89.8 79 L87.4 75.8 M130.6 81 L134 78.6 M130.2 79 L132.6 75.8", "#1b120e", 1.6);
    }
    stroke(ctx, "M109 93 Q108 97 111 97.5", "#D49670", 1.6);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = "#F59AA0";
    ctx.beginPath(); ctx.ellipse(84, 101, 6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(136, 101, 6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    fill(ctx, "M100 102 Q111 117 122 102 Q111 105 100 102Z", "#8E2D2D");
    fill(ctx, "M102 103 Q111 105.5 120 103 L119 105.6 Q111 107.6 103 105.6Z", "#fff");
    fill(ctx, "M105 110 Q111 107 117 110 Q111 114 105 110Z", "#E36F73");
  });
}

/* ---------- torso prints (SVG torso coords unwarped onto the face) ---------- */
function torsoPrint(bg, svg, draw) {
  // svg = { top, bottom, lt, lb, rt, rb } : torso outline in SVG coords
  return canvasTexture(512, 400, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const P = (sx, sy) => {
      const t = (sy - svg.top) / (svg.bottom - svg.top);
      const l = svg.lt + (svg.lb - svg.lt) * t;
      const r = svg.rt + (svg.rb - svg.rt) * t;
      return [((sx - l) / (r - l)) * w, t * h];
    };
    const k = w / (svg.rb - svg.lb);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    draw(ctx, P, k);
  });
}

function daisy(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = "#5E8A5A";
  ctx.beginPath(); ctx.ellipse(-3, 7, 3.2, 1.3, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(3.4, 8, 3.2, 1.3, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#FFFDF4";
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath(); ctx.arc(Math.cos(a) * 2.7, Math.sin(a) * 2.7, 2.1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#F2B33D";
  ctx.beginPath(); ctx.arc(0, 0, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function boyTorsoTex() {
  return torsoPrint("#1F3D80", { top: 132, bottom: 226, lt: 69, lb: 58, rt: 151, rb: 162 }, (ctx, P, k) => {
    const line = (pts, color, width) => {
      ctx.strokeStyle = color; ctx.lineWidth = width * k; ctx.beginPath();
      ctx.moveTo(...P(...pts[0]));
      if (pts.length === 3) ctx.quadraticCurveTo(...P(...pts[1]), ...P(...pts[2]));
      else ctx.lineTo(...P(...pts[1]));
      ctx.stroke();
    };
    line([[80, 131], [110, 168], [140, 131]], "#11265A", 9);
    line([[85, 132], [110, 160], [135, 132]], "#2F55A6", 2.2);
    line([[101, 146], [99, 178]], "#C9D1DE", 3);
    line([[119, 146], [121, 178]], "#C9D1DE", 3);
    ctx.fillStyle = "#8C98AD";
    for (const [x, y] of [[99, 180], [121, 180]]) {
      const [cx, cy] = P(x, y); ctx.fillRect(cx - 2.6 * k, cy - 2 * k, 5.2 * k, 8 * k);
    }
    // kangaroo pocket
    ctx.fillStyle = "#1A3672"; ctx.strokeStyle = "#0D1E46"; ctx.lineWidth = 2.5 * k;
    ctx.beginPath();
    ctx.moveTo(...P(80, 226)); ctx.lineTo(...P(87, 196)); ctx.lineTo(...P(133, 196)); ctx.lineTo(...P(140, 226));
    ctx.fill(); ctx.stroke();
    // subtle fabric seam
    line([[110, 196], [110, 226]], "#16306A", 1.4);
  });
}

function girlTorsoTex() {
  return torsoPrint("#FBDB78", { top: 128, bottom: 196, lt: 73, lb: 67, rt: 147, rb: 153 }, (ctx, P, k) => {
    // square neckline
    ctx.fillStyle = "#F6CBA6"; ctx.strokeStyle = "#E0B13C"; ctx.lineWidth = 2 * k;
    ctx.beginPath();
    ctx.moveTo(...P(92, 128)); ctx.lineTo(...P(92, 150)); ctx.lineTo(...P(128, 150)); ctx.lineTo(...P(128, 128));
    ctx.fill(); ctx.stroke();
    for (const [x, y] of [[98, 162], [124, 168], [80, 146], [140, 150], [86, 176], [112, 178], [140, 178]]) {
      const [cx, cy] = P(x, y); daisy(ctx, cx, cy, k * 0.95);
    }
    // waistband + bow
    const [x0, y0] = P(67, 186); const [x1] = P(153, 186);
    ctx.fillStyle = "#F5CF58"; ctx.fillRect(x0, y0, x1 - x0, 400 - y0);
    ctx.fillStyle = "#FFE896"; ctx.fillRect(x0, y0, x1 - x0, 2.5 * k);
    const [bx, by] = P(110, 191);
    ctx.save(); ctx.translate(bx, by); ctx.scale(k, k);
    ctx.fillStyle = "#FFE07A"; ctx.strokeStyle = "#E0B13C"; ctx.lineWidth = 1.4;
    const bow = new Path2D("M0 0 C-6 -8 -16 -7 -15 0 C-16 7 -6 8 0 0Z M0 0 C6 -8 16 -7 15 0 C16 7 6 8 0 0Z");
    ctx.fill(bow); ctx.stroke(bow);
    ctx.fillStyle = "#F7D35E"; ctx.fillRect(-3.5, -3.5, 7, 7); ctx.strokeRect(-3.5, -3.5, 7, 7);
    ctx.restore();
  });
}

export function dressTex() {
  return canvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = "#FBDB78"; ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 3;
    for (let x = 0; x < w; x += 42) {
      ctx.strokeStyle = "rgba(224,177,60,.7)"; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      ctx.strokeStyle = "rgba(255,241,176,.8)"; ctx.beginPath(); ctx.moveTo(x + 14, 0); ctx.lineTo(x + 14, h); ctx.stroke();
    }
    const r = [[40, 60], [130, 170], [220, 50], [300, 140], [400, 70], [470, 190], [80, 210], [360, 220], [180, 110], [450, 120]];
    r.forEach(([x, y]) => daisy(ctx, x, y, 3.4));
  }, { repeat: true });
}

/* ---------- hair ---------- */
/** Sculpted hair cap: a sphere clamped to a hairline that is high at the front, low at the back */
function capHair({ r = 0.69, cy = 0.5, sy = 1.1, edge, wave = 0.05, part = false, seed = 0 }) {
  const g = new THREE.SphereGeometry(1, 64, 36);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const phi = Math.atan2(v.x, v.z);
    const az = Math.abs(phi) / Math.PI;                  // 0 front … 1 back
    const minY = edge(az, phi);
    let dy = v.y;
    const lim = (minY - cy) / (r * sy);
    let tucked = false;
    if (dy < lim) { dy = lim; tucked = true; }
    const hl = Math.sqrt(Math.max(0, 1 - dy * dy));
    const hn = Math.hypot(v.x, v.z) || 1;
    let x = (v.x / hn) * hl, z = (v.z / hn) * hl;
    // waves only bulge outwards so the head never pokes through
    let rad = r * (1 + wave * (0.5 + 0.3 * Math.sin(phi * 5 + dy * 5 + seed) + 0.2 * Math.sin(phi * 11 - dy * 8 + seed * 2)));
    if (part && z > 0) rad -= 0.025 * Math.exp(-((x / 0.09) ** 2)) * Math.max(0, dy);
    if (tucked) rad *= 0.985;
    p.setXYZ(i, x * rad, cy + dy * rad * sy, z * rad);
  }
  g.computeVertexNormals();
  return g;
}

/** Long hair that streams in the wind (vertex-animated sheet wrapped around the back) */
class FlowHair {
  constructor(material, { top = 0.82, bottom = -1.75, U = 20, V = 30 } = {}) {
    this.U = U; this.V = V;
    const n = (U + 1) * (V + 1);
    this.base = new Float32Array(n * 3);
    this.uvp = new Float32Array(n * 2);
    const pos = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    let k = 0;
    for (let j = 0; j <= V; j++) {
      const vv = j / V;
      for (let i = 0; i <= U; i++) {
        const uu = i / U;
        const spread = THREE.MathUtils.lerp(0.36, 0.66, smooth(0.0, 0.45, vv)); // fraction of circle from the back
        const phi = Math.PI + (uu - 0.5) * 2 * Math.PI * (1 - spread);
        const rx = 0.77 + 0.17 * smooth(0.22, 0.5, vv);
        const rz = 0.77 - 0.1 * vv;
        const wav = 0.035 * Math.sin(vv * 20 + uu * 9) + 0.02 * Math.sin(uu * 31);
        let y = THREE.MathUtils.lerp(top, bottom, vv);
        if (j === V) y += 0.09 * Math.sin(uu * Math.PI * 7);
        const x = Math.sin(phi) * (rx + wav);
        const z = Math.cos(phi) * (rz + wav);
        this.base.set([x, y, z], k * 3);
        pos.set([x, y, z], k * 3);
        this.uvp.set([uu, vv], k * 2);
        uv.set([uu, 1 - vv], k * 2);
        k++;
      }
    }
    const idx = [];
    for (let j = 0; j < V; j++)
      for (let i = 0; i < U; i++) {
        const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.geo = g;
    this.mesh = mesh(g, material);
  }
  /** wind: wind direction in the hair's local space (already scaled by strength) */
  update(t, wind) {
    const p = this.geo.attributes.position.array;
    const n = this.base.length / 3;
    // perpendicular for flutter
    const px = -wind.z, pz = wind.x;
    for (let k = 0; k < n; k++) {
      const u = this.uvp[k * 2], v = this.uvp[k * 2 + 1];
      const w = Math.pow(v, 1.5);
      const fl = Math.sin(t * 13 - v * 8 + u * 3) * 0.09 * v + Math.sin(t * 21 - v * 13 + u * 7) * 0.035 * v;
      p[k * 3] = this.base[k * 3] + wind.x * w + px * fl;
      p[k * 3 + 1] = this.base[k * 3 + 1] + wind.y * w + Math.abs(fl) * 0.4 * v + 0.25 * v * v * Math.hypot(wind.x, wind.z);
      p[k * 3 + 2] = this.base[k * 3 + 2] + wind.z * w + pz * fl;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}

/* ---------- the figure ---------- */
function buildBase(spec) {
  const root = new THREE.Group();
  const legMat = plastic(spec.legColor);
  const hipMat = plastic(spec.hipColor || spec.legColor);

  // hips + legs
  const hips = mesh(new RoundedBoxGeometry(TORSO_BW, 0.34, TORSO_D * 1.02, 2, 0.06).translate(0, 0.14, 0), hipMat);
  root.add(hips);
  const legs = [];
  for (const s of [1, -1]) {
    const pivot = new THREE.Group();
    pivot.position.set(0.49 * s, 0, 0);
    pivot.add(mesh(legGeo(), legMat));
    pivot.add(mesh(footGeo(), plastic(spec.shoeColor || spec.legColor)));
    root.add(pivot);
    legs.push(pivot);
  }

  // upper body (leans from the waist)
  const upper = new THREE.Group();
  root.add(upper);
  const base = plastic(spec.torsoColor);
  const print = plastic("#ffffff", { map: spec.torsoTex });
  const torso = mesh(torsoGeo(), [base, base, base, base, print, base]);
  upper.add(torso);

  const neck = mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.16, 20).translate(0, NECK_Y + 0.07, 0), plastic(spec.skin));
  upper.add(neck);

  // arms
  const arms = [];
  for (const s of [1, -1]) {
    const pivot = new THREE.Group();
    pivot.position.set(SHOULDER_X * s, SHOULDER_Y, 0);
    const { geo, end } = armGeo(s);
    pivot.add(mesh(geo, plastic(spec.armColor)));
    const hand = new THREE.Group();
    hand.position.copy(end);
    hand.rotation.x = 0.35;
    hand.add(mesh(handGeo(), plastic(spec.skin)));
    pivot.add(hand);
    pivot.userData.hand = hand;
    upper.add(pivot);
    arms.push(pivot);
  }

  // head
  const head = new THREE.Group();
  head.position.set(0, NECK_Y + 0.14, 0);
  const faceOpen = spec.face(false), faceClosed = spec.face(true);
  const faceMat = plastic("#ffffff", { map: faceOpen, clearcoat: 0.3 });
  head.add(mesh(headGeo(), faceMat));
  upper.add(head);

  return {
    root, hips, upper, torso, head, faceMat, faceOpen, faceClosed,
    legL: legs[0], legR: legs[1], armL: arms[0], armR: arms[1],
    blink(closed) { faceMat.map = closed ? faceClosed : faceOpen; },
  };
}

export function buildBoy() {
  const fig = buildBase({
    skin: "#FFCD1C",
    legColor: "#E2CC94",
    shoeColor: "#D5BF86",
    torsoColor: "#1F3D80",
    armColor: "#1F3D80",
    torsoTex: boyTorsoTex(),
    face: boyFace,
  });
  const hairMat = plastic("#3A2316", { roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5, side: THREE.DoubleSide });
  const hair = mesh(capHair({
    r: 0.73, sy: 1.06, wave: 0.07, seed: 1.7,
    edge: (az, phi) => {
      const fringe = 0.035 * Math.sin(phi * 14);
      if (az < 0.32) return 0.71 + fringe;
      if (az < 0.55) return THREE.MathUtils.lerp(0.71, 0.36, (az - 0.32) / 0.23);
      return THREE.MathUtils.lerp(0.36, 0.1, (az - 0.55) / 0.45);
    },
  }), hairMat);
  fig.head.add(hair);
  fig.hair = hair;

  // hood bunched around the back of the neck
  // torus gap (centred at 1.625π) is turned to face forward (+z)
  const hoodGeo = new THREE.TorusGeometry(0.46, 0.17, 10, 24, Math.PI * 1.25)
    .rotateZ(-1.125 * Math.PI).rotateX(Math.PI / 2).scale(1.15, 1, 1);
  const hood = mesh(hoodGeo, plastic("#1B3777"));
  hood.position.set(0, NECK_Y + 0.04, -0.06);
  fig.upper.add(hood);
  return fig;
}

export function buildGirl() {
  const fig = buildBase({
    skin: "#F6CBA6",
    legColor: "#F6CBA6",
    hipColor: "#F5CF58",
    shoeColor: "#F3E3C3",
    torsoColor: "#FBDB78",
    armColor: "#F4C8A2",
    torsoTex: girlTorsoTex(),
    face: girlFace,
  });
  const dress = plastic("#ffffff", { map: dressTex(), roughness: 0.45, clearcoat: 0.2 });
  const dressPlain = plastic("#FBD96F", { roughness: 0.45, clearcoat: 0.2 });

  // flared skirt round the hips
  const skirt = mesh(new THREE.CylinderGeometry(1.02, 1.18, 0.62, 40, 1, true).scale(1, 1, 0.62).translate(0, 0.08, 0),
    plastic("#ffffff", { map: dressTex(), roughness: 0.45, clearcoat: 0.2, side: THREE.DoubleSide }));
  fig.root.add(skirt);
  // the skirt drapes over the thighs: one drape per leg so it follows the pose
  for (const leg of [fig.legL, fig.legR]) {
    const drape = mesh(new RoundedBoxGeometry(1.02, 0.86, 1.1, 2, 0.12).translate(0, -0.36, 0), dress);
    leg.add(drape);
    const hem = mesh(new THREE.TorusGeometry(0.5, 0.06, 6, 20).scale(1, 1.08, 1).rotateX(Math.PI / 2).translate(0, -0.8, 0), dressPlain);
    leg.add(hem);
  }

  // puff sleeves + bracelet
  for (const arm of [fig.armL, fig.armR]) {
    arm.add(mesh(new THREE.SphereGeometry(0.34, 20, 14).scale(1, 0.9, 1).translate(0.04 * Math.sign(arm.position.x), -0.08, 0), dressPlain));
  }
  const bracelet = mesh(new THREE.TorusGeometry(0.13, 0.03, 8, 20).rotateX(Math.PI / 2), plastic("#D9A43A", { metalness: 0.8, roughness: 0.25 }));
  bracelet.position.set(0, 0.06, 0);
  fig.armR.userData.hand.add(bracelet);

  const hairMat = plastic("#4A2818", { roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5, side: THREE.DoubleSide });
  const cap = mesh(capHair({
    r: 0.73, sy: 1.06, wave: 0.035, part: true, seed: 0.4,
    edge: (az) => {
      if (az < 0.2) return THREE.MathUtils.lerp(0.86, 0.66, az / 0.2);
      if (az < 0.42) return THREE.MathUtils.lerp(0.66, 0.2, (az - 0.2) / 0.22);
      return 0.12;
    },
  }), hairMat);
  fig.head.add(cap);

  // locks framing the face
  for (const s of [1, -1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.5 * s, 0.86, 0.3),
      new THREE.Vector3(0.63 * s, 0.5, 0.2),
      new THREE.Vector3(0.66 * s, 0.1, 0.08),
      new THREE.Vector3(0.7 * s, -0.25, 0.02),
    ]);
    const lock = new THREE.TubeGeometry(curve, 20, 0.11, 10, false);
    const p = lock.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      p.setX(i, p.getX(i) + 0.03 * Math.sin(y * 14) * s);
    }
    lock.computeVertexNormals();
    fig.head.add(mesh(lock, hairMat));
  }

  const flow = new FlowHair(hairMat);
  fig.head.add(flow.mesh);
  fig.flowHair = flow;

  // yellow bow on her right side
  const bow = new THREE.Group();
  const bowMat = plastic("#FFDD6A");
  const bowDark = plastic("#F3C94B");
  for (const s of [1, -1]) {
    bow.add(mesh(new THREE.SphereGeometry(0.2, 18, 12).scale(1.1, 0.72, 0.42).translate(0.19 * s, 0, 0), bowMat));
  }
  bow.add(mesh(new THREE.SphereGeometry(0.085, 12, 10), bowDark));
  const tails = [];
  for (const s of [1, -1]) {
    const t = new THREE.Group();
    t.add(mesh(new RoundedBoxGeometry(0.1, 0.32, 0.03, 1, 0.012).translate(0, -0.16, 0), bowDark));
    t.position.set(0.04 * s, -0.04, -0.02);
    t.rotation.z = 0.35 * s;
    bow.add(t);
    tails.push(t);
  }
  bow.position.set(-0.5, 1.02, 0.12);
  bow.rotation.set(0.1, -0.55, 0.5);
  fig.head.add(bow);
  fig.bowTails = tails;

  // thin round glasses
  const frame = plastic("#7A4A2E", { metalness: 0.35, roughness: 0.3 });
  const lens = new THREE.MeshPhysicalMaterial({ color: "#ffffff", transparent: true, opacity: 0.16, roughness: 0.04, clearcoat: 1, depthWrite: false });
  const a = 0.3295, ey = 0.46, gr = 0.665;
  for (const s of [1, -1]) {
    const g = new THREE.Group();
    g.position.set(Math.sin(a) * gr * s, ey, Math.cos(a) * gr);
    g.rotation.y = a * s;
    g.add(mesh(new THREE.TorusGeometry(0.155, 0.02, 8, 32), frame, { cast: false }));
    g.add(mesh(new THREE.CircleGeometry(0.15, 28), lens, { cast: false }));
    fig.head.add(g);
    // temple arm back towards the ear
    const from = new THREE.Vector3(Math.sin(a) * gr * s + Math.cos(a) * 0.15 * s, ey + 0.01, Math.cos(a) * gr - Math.sin(a) * 0.15);
    const to = new THREE.Vector3(0.63 * s, ey + 0.04, -0.05);
    const len = from.distanceTo(to);
    const temple = mesh(new THREE.CylinderGeometry(0.016, 0.016, len, 6), frame, { cast: false });
    temple.position.copy(from).add(to).multiplyScalar(0.5);
    temple.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    fig.head.add(temple);
  }
  const bridge = mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 12, Math.PI), frame, { cast: false });
  bridge.position.set(0, ey + 0.02, gr + 0.005);
  fig.head.add(bridge);

  return fig;
}

export { FlowHair };
