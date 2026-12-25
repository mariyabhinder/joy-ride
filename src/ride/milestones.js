/* ==========================================================
   Year milestones — brick-built roadside milestone stones
   (white post, coloured rounded cap) printed with a year,
   set at fixed distances along the far footpath.
   ========================================================== */
import * as THREE from "three";
import { plastic, brickGeo, studGeo, Batcher, M, canvasTexture, cached } from "./lego.js";

import { STORY } from "./story.js";

// one stone per chapter of her story, spaced by how long that chapter is
export const YEARS = STORY.stones.map((s) => s.year);
const SHOW = 260;           // only draw stones this close (fog hides the rest)

const W = 3, D = 2, BODY_H = 3.6, BASE_H = 0.4;
const CAP_R = W / 2;
// Lego palette, one per year; ink is the colour of the heart on the cap
export const CAPS = [
  { c: "#FFD500", ink: "#E3000B" },
  { c: "#E3000B", ink: "#FFFFFF" },
  { c: "#0057A8", ink: "#FFFFFF" },
  { c: "#00852B", ink: "#FFFFFF" },
  { c: "#FF8A1F", ink: "#FFFFFF" },
  { c: "#FF7EB6", ink: "#FFFFFF" },
];

function heartPath(ctx, cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.35);
  ctx.bezierCurveTo(cx - s * 1.1, cy - s * 0.35, cx - s * 0.55, cy - s * 1.05, cx, cy - s * 0.45);
  ctx.bezierCurveTo(cx + s * 0.55, cy - s * 1.05, cx + s * 1.1, cy - s * 0.35, cx, cy + s * 0.35);
  ctx.closePath();
}

/** printed face of the post: big year, little hearts under it */
function yearTex(year, accent) {
  return canvasTexture(512, 614, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#1c2b40";
    ctx.font = `900 188px system-ui, "Segoe UI", Arial, sans-serif`;
    ctx.fillText(String(year), w / 2, h * 0.4);
    // painted band + hearts, like the stripe on a highway stone
    ctx.fillStyle = accent;
    ctx.fillRect(w * 0.14, h * 0.6, w * 0.72, 14);
    for (let i = -1; i <= 1; i++) {
      heartPath(ctx, w / 2 + i * 70, h * 0.76, 26);
      ctx.fillStyle = i ? "#FF7EB6" : "#E3000B";
      ctx.fill();
    }
  });
}

function capTex(ink) {
  return cached("capTex" + ink, () => canvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    heartPath(ctx, w / 2, h * 0.58, 92);
    ctx.fillStyle = ink;
    ctx.fill();
  }));
}

function decal(tex, w, h) {
  const m = new THREE.Mesh(
    cached(`decal:${w}:${h}`, () => new THREE.PlaneGeometry(w, h)),
    new THREE.MeshStandardMaterial({
      map: tex, transparent: true, roughness: 0.35,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }),
  );
  m.receiveShadow = true;
  return m;
}

function buildStone(year, i) {
  const g = new THREE.Group();
  const cap = CAPS[i % CAPS.length];
  const B = new Batcher();
  const white = plastic("#F4F4F4");
  const capMat = plastic(cap.c);

  // grey footing plate with studs, two small round plates as edging
  B.add(brickGeo(5, 3, BASE_H), plastic("#6C6E68"), M(0, 0, 0));
  // post: three stacked white bricks (seams show, Lego style)
  for (let k = 0; k < 3; k++) B.add(brickGeo(W, D, 1.2, false), white, M(0, BASE_H + k * 1.2, 0));
  // rounded cap: half cylinder across the post, stud on the crown
  const dome = cached("msDome", () =>
    new THREE.CylinderGeometry(CAP_R, CAP_R, D, 28, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2));
  const top = BASE_H + BODY_H;
  B.add(dome, capMat, M(0, top, 0));
  B.add(brickGeo(W, D, 0.25, false), capMat, M(0, top - 0.25, 0));   // painted collar
  B.add(studGeo(), capMat, M(0, top + CAP_R - 0.03, 0, 0, 0, 0, 1.3));
  B.build(g, { cast: true, receive: true });

  // printed faces front (towards the road/camera) and back
  const face = yearTex(year, cap.c);
  const heart = capTex(cap.ink);
  for (const side of [1, -1]) {
    const f = decal(face, W * 0.92, BODY_H * 0.92);
    f.position.set(0, BASE_H + BODY_H / 2, side * (D / 2 + 0.002));
    const hh = decal(heart, 1.15, 1.15);
    hh.position.set(0, top + 0.5, side * (D / 2 + 0.004));
    if (side < 0) { f.rotation.y = Math.PI; hh.rotation.y = Math.PI; }
    g.add(f, hh);
  }
  return g;
}

export class Milestones {
  /** z: where on the footpath the stones stand; facing: yaw towards the camera */
  constructor(scene, z, facing = 0.45) {
    this.items = YEARS.map((year, i) => {
      const g = buildStone(year, i);
      g.position.set(0, 0, z);
      g.rotation.y = facing;
      g.visible = false;
      g.userData = { year, x0: STORY.stones[i].x, color: CAPS[i % CAPS.length].c };
      scene.add(g);
      return g;
    });
  }

  /** start counting from here, so every ride begins before 2022 */
  reset(dist) {
    this.origin = dist;
    for (const g of this.items) g.userData.px = undefined;
  }

  /** distance travelled since this ride started */
  rel(dist) { return dist - (this.origin || 0); }

  update(dist) {
    dist = this.rel(dist);
    for (const g of this.items) {
      const x = g.userData.x0 - dist;
      g.position.x = x;
      g.visible = x > -SHOW && x < SHOW;
    }
  }
}
