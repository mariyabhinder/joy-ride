/* ==========================================================
   The scooter — an Activa-style step-through, Lego scale.
   Local frame: faces +x, up +y, z = across (+z = near side).
   ========================================================== */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { plastic, rubber, chrome, mesh, merge, brickGeo, canvasTexture, studGeo } from "./lego.js";

export const WHEEL_R = 0.95;
export const REAR_X = -2.3;
export const FRONT_X = 3.0;

/* seating anchors used to place the riders */
export const SEAT = {
  boy: new THREE.Vector3(0.0, 2.9, 0),       // seat surface under the rider's hips
  girl: new THREE.Vector3(-1.85, 3.08, 0),   // pillion surface
  grips: new THREE.Vector3(1.22, 4.02, 1.05),
  footrest: new THREE.Vector3(-1.85, 2.0, 1.55),
  exhaust: new THREE.Vector3(-3.85, 0.82, 0.95),
};

function extrude(shape, depth, bevel = 0.14, curve = 24) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: curve, steps: 1,
  });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

function wheel(front) {
  const g = new THREE.Group();
  // tyre: lathe profile around the axle
  const V = THREE.Vector2;
  const prof = [
    new V(0.6, -0.36), new V(0.84, -0.36), new V(0.92, -0.33), new V(0.95, -0.24),
    new V(0.955, 0), new V(0.95, 0.24), new V(0.92, 0.33), new V(0.84, 0.36), new V(0.6, 0.36),
  ];
  const tyreParts = [new THREE.LatheGeometry(prof, 56)];
  // chunky tread blocks (they make the spin readable)
  const N = 30;
  // lathe axis is y, so tread blocks sit on radius in the xz plane, offset along y
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    for (const off of [-0.15, 0.15]) {
      const b = new RoundedBoxGeometry(0.13, 0.2, 0.06, 1, 0.02);
      b.translate(0, off + (i % 2 ? 0.04 : -0.04) * Math.sign(off), 0.955);
      b.rotateY(a);
      tyreParts.push(b);
    }
  }
  const tyreGeo = merge(tyreParts);
  tyreGeo.rotateX(Math.PI / 2);
  g.add(mesh(tyreGeo, rubber("#202024")));

  // rim (Lego light bluish grey) with spokes and a cross-axle hub
  const rimMat = plastic("#A5A9B4", { metalness: 0.25, roughness: 0.3 });
  const rimParts = [new THREE.CylinderGeometry(0.6, 0.6, 0.6, 40).rotateX(Math.PI / 2)];
  rimParts.push(new THREE.TorusGeometry(0.6, 0.045, 8, 40).translate(0, 0, 0.3));
  rimParts.push(new THREE.TorusGeometry(0.6, 0.045, 8, 40).translate(0, 0, -0.3));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    for (const z of [0.32, -0.32]) {
      rimParts.push(new RoundedBoxGeometry(0.12, 0.44, 0.08, 1, 0.03).translate(0, 0.32, z).rotateZ(a));
    }
  }
  rimParts.push(new THREE.CylinderGeometry(0.22, 0.22, 0.8, 24).rotateX(Math.PI / 2));
  g.add(mesh(merge(rimParts), rimMat));
  const hubMat = plastic("#2b2d33");
  for (const z of [0.401, -0.401]) {
    g.add(mesh(new THREE.BoxGeometry(0.26, 0.07, 0.01).translate(0, 0, z), hubMat, { cast: false }));
    g.add(mesh(new THREE.BoxGeometry(0.07, 0.26, 0.01).translate(0, 0, z), hubMat, { cast: false }));
  }
  if (front) {
    const disc = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.035, 36).rotateX(Math.PI / 2).translate(0, 0, -0.42),
      chrome("#b8bcc4"));
    g.add(disc);
  }
  return g;
}

function stickerTex() {
  return canvasTexture(512, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.font = "italic 900 84px 'Trebuchet MS', 'Segoe UI', sans-serif";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(0,0,0,.35)";
    ctx.lineWidth = 10;
    ctx.strokeText("joyride", 26, h / 2 + 4);
    ctx.fillStyle = "#ffffff";
    ctx.fillText("joyride", 22, h / 2);
    ctx.fillStyle = "#FFD43B";
    ctx.beginPath(); ctx.arc(w - 46, h / 2 - 2, 16, 0, Math.PI * 2); ctx.fill();
  });
}

export function buildScooter() {
  const root = new THREE.Group();
  const body = new THREE.Group();    // everything sprung (rides on the suspension)
  root.add(body);

  // own (uncached) copies: the paint is recoloured mid-story (red → black in 2026)
  const paint = plastic("#D4161E", { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }).clone();
  const paintDark = plastic("#9E0F15", { roughness: 0.3, clearcoat: 0.8 }).clone();
  const black = plastic("#1d1e22", { roughness: 0.5, clearcoat: 0.2 });
  const grey = plastic("#5b5f68", { roughness: 0.45, metalness: 0.2 });
  const seatMat = plastic("#2a2120", { roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const steel = chrome();

  /* ---- rear body cowl (under the seat, over the rear wheel) ---- */
  const cowl = new THREE.Shape();
  cowl.moveTo(0.42, 1.72);
  cowl.lineTo(0.18, 2.46);
  cowl.quadraticCurveTo(-1.8, 2.52, -3.35, 2.68);
  cowl.quadraticCurveTo(-3.98, 2.72, -3.98, 2.32);
  cowl.quadraticCurveTo(-3.95, 1.86, -3.55, 1.62);
  cowl.absarc(REAR_X, 0.95, 1.22, Math.PI * 0.86, Math.PI * 0.13, true);
  cowl.lineTo(-0.7, 1.25);
  cowl.lineTo(0.42, 1.25);
  cowl.closePath();
  body.add(mesh(extrude(cowl, 1.46, 0.16), paint));

  // chrome trim line + sticker on the near side panel
  const trim = mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.2, 8).rotateZ(Math.PI / 2), steel, { cast: false });
  trim.position.set(-1.75, 2.12, 0.9);
  trim.rotation.z = 0.075;
  body.add(trim);
  const sticker = mesh(new THREE.PlaneGeometry(2.0, 0.5),
    new THREE.MeshPhysicalMaterial({ map: stickerTex(), transparent: true, roughness: 0.3, clearcoat: 1, polygonOffset: true, polygonOffsetFactor: -2 }),
    { cast: false });
  sticker.position.set(-1.6, 1.78, 0.895);
  body.add(sticker);
  const sticker2 = sticker.clone();
  sticker2.rotation.y = Math.PI;
  sticker2.position.z = -0.895;
  body.add(sticker2);

  /* ---- floorboard ---- */
  const floor = mesh(new RoundedBoxGeometry(1.75, 0.5, 1.72, 3, 0.12), paint);
  floor.position.set(0.82, 1.6, 0);
  body.add(floor);
  const mat = mesh(new RoundedBoxGeometry(1.55, 0.05, 1.42, 2, 0.02), rubber("#2a2b2f"));
  mat.position.set(0.82, 1.86, 0);
  body.add(mat);
  for (let i = 0; i < 6; i++) {
    const rib = mesh(new THREE.BoxGeometry(0.06, 0.03, 1.3), rubber("#3a3b40"), { cast: false });
    rib.position.set(0.17 + i * 0.26, 1.9, 0);
    body.add(rib);
  }
  // underbody frame
  const frame = mesh(new RoundedBoxGeometry(2.4, 0.4, 1.2, 2, 0.1), grey);
  frame.position.set(0.3, 1.2, 0);
  body.add(frame);

  /* ---- front apron / leg shield ---- */
  const apron = new THREE.Shape();
  apron.moveTo(1.55, 1.36);
  apron.lineTo(1.95, 1.36);
  apron.quadraticCurveTo(2.3, 1.62, 2.55, 2.5);
  apron.quadraticCurveTo(2.62, 2.95, 2.36, 3.62);
  apron.lineTo(1.95, 3.66);
  apron.quadraticCurveTo(1.68, 2.6, 1.55, 1.9);
  apron.closePath();
  body.add(mesh(extrude(apron, 2.0, 0.16), paint));
  // inner glove-box panel (dark) facing the rider
  const inner = mesh(new RoundedBoxGeometry(0.12, 1.55, 1.9, 2, 0.05), black);
  inner.position.set(1.56, 2.55, 0);
  inner.rotation.z = -0.1;
  body.add(inner);
  // chrome emblem strip down the nose + indicators
  const strip = mesh(new RoundedBoxGeometry(0.1, 1.1, 0.32, 2, 0.04), steel);
  strip.position.set(2.62, 2.75, 0);
  strip.rotation.z = 0.24;
  body.add(strip);
  const amber = plastic("#FF9A1F", { emissive: "#ff7a00", emissiveIntensity: 0.35, roughness: 0.15, transmission: 0.2 });
  for (const z of [0.95, -0.95]) {
    const ind = mesh(new THREE.SphereGeometry(0.15, 16, 12).scale(0.7, 0.8, 1.3), amber, { cast: false });
    ind.position.set(2.5, 3.05, z);
    body.add(ind);
  }

  /* ---- front fender over the front wheel ---- */
  const fender = new THREE.Shape();
  fender.absarc(FRONT_X, 0.95, 1.16, Math.PI * 0.12, Math.PI * 0.82, false);
  fender.absarc(FRONT_X, 0.95, 1.04, Math.PI * 0.82, Math.PI * 0.12, true);
  fender.closePath();
  body.add(mesh(extrude(fender, 0.7, 0.06, 32), paint));

  /* ---- steering: fork, column, handle cover with headlight ---- */
  const steer = new THREE.Group();   // pivot so it can wiggle with the road
  steer.position.set(2.35, 2.9, 0);
  body.add(steer);
  const forkMat = steel;
  for (const z of [0.42, -0.42]) {
    const from = new THREE.Vector3(FRONT_X, 0.95, z).sub(steer.position);
    const to = new THREE.Vector3(2.38, 2.6, z * 0.8).sub(steer.position);
    const len = from.distanceTo(to);
    const fork = mesh(new THREE.CylinderGeometry(0.11, 0.12, len, 14), forkMat);
    fork.position.copy(from).add(to).multiplyScalar(0.5);
    fork.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    steer.add(fork);
  }
  const column = mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.4, 16), paintDark);
  column.position.set(-0.32, 0.7, 0);
  column.rotation.z = 0.42;
  steer.add(column);

  const cover = new THREE.Group();
  cover.position.set(-0.55, 1.15, 0);
  steer.add(cover);
  const coverShape = new THREE.Shape();
  coverShape.moveTo(-0.4, -0.16);
  coverShape.quadraticCurveTo(0.15, -0.26, 0.48, -0.1);
  coverShape.quadraticCurveTo(0.6, 0.06, 0.42, 0.2);
  coverShape.quadraticCurveTo(0.0, 0.28, -0.38, 0.18);
  coverShape.quadraticCurveTo(-0.5, 0.01, -0.4, -0.16);
  cover.add(mesh(extrude(coverShape, 0.95, 0.1), paint));
  // headlight
  const lamp = new THREE.MeshPhysicalMaterial({ color: "#fffdf2", emissive: "#fff6d8", emissiveIntensity: 1.6, roughness: 0.05, clearcoat: 1 });
  const head = mesh(new THREE.SphereGeometry(0.3, 24, 16).scale(0.35, 0.55, 1.35), lamp, { cast: false });
  head.position.set(0.66, 0.03, 0);
  cover.add(head);
  const bezel = mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 32).scale(1, 0.55, 1.35).rotateY(Math.PI / 2), steel, { cast: false });
  bezel.scale.set(1, 1, 1);
  bezel.position.set(0.67, 0.03, 0);
  bezel.rotation.set(0, 0, 0);
  cover.add(bezel);
  // a 1×2 studded tile on top: the Lego tell
  const tile = mesh(brickGeo(2, 1, 0.2, true), plastic("#F2F3F2"));
  tile.position.set(-0.1, 0.33, 0);
  tile.rotation.y = Math.PI / 2;
  tile.scale.setScalar(0.55);
  cover.add(tile);
  // speedo
  const speedo = mesh(new RoundedBoxGeometry(0.06, 0.24, 0.5, 2, 0.03), plastic("#0f1114", { roughness: 0.1, clearcoat: 1 }), { cast: false });
  speedo.position.set(-0.5, 0.12, 0);
  speedo.rotation.z = 0.5;
  cover.add(speedo);

  // handlebar: bars sweep back to the grips
  const gripMat = rubber("#141416");
  for (const s of [1, -1]) {
    const gp = SEAT.grips.clone().setZ(SEAT.grips.z * s).sub(steer.position).sub(cover.position);
    const from = new THREE.Vector3(-0.2, 0.05, 0.55 * s);
    const to = new THREE.Vector3(gp.x + 0.05, gp.y, 0.85 * s);
    const len = from.distanceTo(to);
    const bar = mesh(new THREE.CylinderGeometry(0.07, 0.07, len, 10), steel);
    bar.position.copy(from).add(to).multiplyScalar(0.5);
    bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    cover.add(bar);
    const grip = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.55, 14).rotateX(Math.PI / 2), gripMat);
    grip.position.set(gp.x, gp.y, gp.z + 0.08 * s);
    cover.add(grip);
    const end = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 14).rotateX(Math.PI / 2), steel);
    end.position.set(gp.x, gp.y, gp.z + 0.38 * s);
    cover.add(end);
    // brake lever
    const lever = mesh(new RoundedBoxGeometry(0.05, 0.06, 0.55, 1, 0.02), steel);
    lever.position.set(gp.x + 0.22, gp.y - 0.02, gp.z - 0.02 * s);
    cover.add(lever);
    // mirror
    const stalkFrom = new THREE.Vector3(-0.05, 0.25, 0.5 * s);
    const stalkTo = new THREE.Vector3(-0.25, 1.0, 0.82 * s);
    const sl = stalkFrom.distanceTo(stalkTo);
    const stalk = mesh(new THREE.CylinderGeometry(0.035, 0.035, sl, 8), black);
    stalk.position.copy(stalkFrom).add(stalkTo).multiplyScalar(0.5);
    stalk.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), stalkTo.clone().sub(stalkFrom).normalize());
    cover.add(stalk);
    const mirror = mesh(new THREE.SphereGeometry(0.2, 18, 12).scale(0.18, 0.72, 1), black);
    mirror.position.copy(stalkTo).add(new THREE.Vector3(0, 0.1, 0.06 * s));
    cover.add(mirror);
    const glass = mesh(new THREE.CircleGeometry(0.13, 20).scale(0.72, 1, 1), chrome("#e8eef5"), { cast: false });
    glass.rotation.y = -Math.PI / 2;
    glass.position.copy(mirror.position).add(new THREE.Vector3(-0.04, 0, 0));
    glass.scale.set(1, 1, 1);
    cover.add(glass);
  }

  /* ---- seat ---- */
  const seat = new THREE.Shape();
  seat.moveTo(0.56, 2.42);
  seat.quadraticCurveTo(0.66, 2.78, 0.24, 2.8);
  seat.lineTo(-0.72, 2.74);
  seat.quadraticCurveTo(-1.02, 2.74, -1.22, 2.94);
  seat.lineTo(-3.0, 3.0);
  seat.quadraticCurveTo(-3.38, 3.0, -3.34, 2.72);
  seat.lineTo(-3.1, 2.5);
  seat.lineTo(0.2, 2.42);
  seat.closePath();
  body.add(mesh(extrude(seat, 1.3, 0.16), seatMat));
  // piping line
  const piping = mesh(new THREE.TorusGeometry(1.0, 0.025, 6, 40, Math.PI).scale(1.9, 0.12, 0.86).rotateX(Math.PI / 2), plastic("#8a6a55"), { cast: false });
  piping.position.set(-1.35, 2.6, 0);
  body.add(piping);

  /* ---- rear: studded luggage plate, grab rail, tail light ---- */
  const rack = mesh(brickGeo(2, 2, 0.4, true), plastic("#9BA19D"));
  rack.position.set(-3.55, 2.68, 0);
  body.add(rack);
  const railPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.6, 2.75, 0.98),
    new THREE.Vector3(-3.3, 3.05, 0.98),
    new THREE.Vector3(-4.05, 3.08, 0.6),
    new THREE.Vector3(-4.12, 3.08, 0),
    new THREE.Vector3(-4.05, 3.08, -0.6),
    new THREE.Vector3(-3.3, 3.05, -0.98),
    new THREE.Vector3(-2.6, 2.75, -0.98),
  ]);
  body.add(mesh(new THREE.TubeGeometry(railPath, 48, 0.07, 10, false), steel));
  const tail = mesh(new RoundedBoxGeometry(0.22, 0.32, 1.1, 2, 0.08),
    new THREE.MeshPhysicalMaterial({ color: "#e0101a", emissive: "#ff1020", emissiveIntensity: 0.9, roughness: 0.1, clearcoat: 1, transmission: 0.1 }),
    { cast: false });
  tail.position.set(-4.1, 2.34, 0);
  body.add(tail);
  for (const z of [0.75, -0.75]) {
    const ind = mesh(new THREE.SphereGeometry(0.12, 14, 10).scale(0.7, 0.8, 1.2), amber, { cast: false });
    ind.position.set(-4.05, 2.32, z);
    body.add(ind);
  }
  const plate = mesh(new RoundedBoxGeometry(0.04, 0.32, 0.7, 1, 0.02), plastic("#f5f2e6"), { cast: false });
  plate.position.set(-4.0, 1.86, 0);
  plate.rotation.z = 0.2;
  body.add(plate);

  /* ---- engine, swing arm, exhaust (near side) ---- */
  const engine = mesh(new RoundedBoxGeometry(2.1, 0.7, 0.5, 3, 0.18), grey);
  engine.position.set(-1.35, 0.98, 0.62);
  body.add(engine);
  const fins = mesh(new RoundedBoxGeometry(0.7, 0.5, 0.56, 2, 0.12), plastic("#3e4148", { metalness: 0.4, roughness: 0.4 }));
  fins.position.set(-0.55, 1.05, 0.6);
  body.add(fins);
  const pipe = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.5, 0.75, 0.45),
    new THREE.Vector3(-1.2, 0.55, 0.85),
    new THREE.Vector3(-2.2, 0.66, 0.98),
    new THREE.Vector3(-2.6, 0.78, 0.98),
  ]);
  body.add(mesh(new THREE.TubeGeometry(pipe, 24, 0.09, 10, false), steel));
  const muffler = mesh(new THREE.CapsuleGeometry(0.25, 1.1, 6, 16).rotateZ(Math.PI / 2), black);
  muffler.position.set(-3.05, 0.82, 0.98);
  muffler.rotation.z = 0.1;
  body.add(muffler);
  const shield = mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.8, 20, 1, true, -Math.PI * 0.15, Math.PI * 0.95).rotateZ(Math.PI / 2), steel);
  shield.position.set(-3.0, 0.84, 0.98);
  shield.rotation.z = 0.1;
  body.add(shield);
  const tip = mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.25, 16).rotateZ(Math.PI / 2), steel);
  tip.position.set(-3.72, 0.86, 0.98);
  body.add(tip);
  const tipHole = mesh(new THREE.CircleGeometry(0.1, 16).rotateY(-Math.PI / 2), plastic("#0a0a0a"), { cast: false });
  tipHole.position.set(-3.851, 0.86, 0.98);
  body.add(tipHole);

  /* ---- side-saddle footrest for her (near side) ---- */
  const step = mesh(brickGeo(2, 2, 0.4, true), plastic("#3a3d44"));
  step.position.set(SEAT.footrest.x, SEAT.footrest.y - 0.4, SEAT.footrest.z);
  body.add(step);
  const strut = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 8).rotateX(Math.PI / 2), steel);
  strut.position.set(SEAT.footrest.x, SEAT.footrest.y - 0.3, 1.0);
  body.add(strut);
  const strutDown = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8), steel);
  strutDown.position.set(SEAT.footrest.x - 0.6, SEAT.footrest.y - 0.62, 1.05);
  strutDown.rotation.x = 0.4;
  body.add(strutDown);
  // saree guard over the rear wheel (near side)
  const guard = mesh(new THREE.TorusGeometry(0.98, 0.04, 6, 30, Math.PI * 0.75), steel);
  guard.position.set(REAR_X, 0.95, 1.18);
  guard.rotation.z = Math.PI * 0.15;
  body.add(guard);

  /* ---- wheels (unsprung) ---- */
  const rear = wheel(false);
  rear.position.set(REAR_X, WHEEL_R, 0);
  const front = wheel(true);
  front.position.set(FRONT_X, WHEEL_R, 0);
  root.add(rear, front);

  // shock absorber visual for the rear
  const shock = mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.1, 10), plastic("#d8b23a", { metalness: 0.5, roughness: 0.3 }));
  shock.position.set(-3.0, 1.55, -0.62);
  shock.rotation.z = -0.35;
  body.add(shock);

  root.traverse((o) => { if (o.isMesh && o.castShadow === undefined) o.castShadow = true; });

  return { root, body, steer, wheels: [rear, front], tail, headlight: head, paint, paintDark };
}
