/* ==========================================================
   Effects — exhaust puffs, wind streaks, floating hearts
   ========================================================== */
import * as THREE from "three";
import { SEAT } from "./scooter.js";

function heartGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.9);
  s.bezierCurveTo(-0.25, -0.6, -1.0, -0.25, -1.0, 0.25);
  s.bezierCurveTo(-1.0, 0.75, -0.45, 0.95, 0, 0.55);
  s.bezierCurveTo(0.45, 0.95, 1.0, 0.75, 1.0, 0.25);
  s.bezierCurveTo(1.0, -0.25, 0.25, -0.6, 0, -0.9);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 5, curveSegments: 24 });
  g.center();
  return g;
}

export class Effects {
  constructor(scene, scooter) {
    this.scene = scene;
    this.scooter = scooter;

    /* exhaust puffs */
    this.puffs = [];
    const puffGeo = new THREE.SphereGeometry(0.5, 12, 10);
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(puffGeo, new THREE.MeshStandardMaterial({ color: "#e9edf2", transparent: true, opacity: 0, roughness: 1, depthWrite: false }));
      m.visible = false;
      m.userData = { life: 0, max: 1, v: new THREE.Vector3() };
      scene.add(m);
      this.puffs.push(m);
    }
    this.puffT = 0;
    this.puffIdx = 0;

    /* wind streaks */
    this.streaks = [];
    const sGeo = new THREE.BoxGeometry(1, 0.025, 0.025);
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(sGeo, new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true }));
      this.resetStreak(m, true);
      scene.add(m);
      this.streaks.push(m);
    }

    /* hearts */
    this.hearts = [];
    const hGeo = heartGeo();
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(hGeo, new THREE.MeshPhysicalMaterial({
        color: "#ff3d7f", roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 1,
        emissive: "#ff2a6a", emissiveIntensity: 0.15,
      }));
      m.visible = false;
      m.castShadow = true;
      m.userData = { life: 0, max: 2.6, v: new THREE.Vector3(), spin: 0, size: 0.3 };
      scene.add(m);
      this.hearts.push(m);
    }
    this._v = new THREE.Vector3();
  }

  resetStreak(m, anywhere, behind = false) {
    const d = m.userData;
    d.len = 2 + Math.random() * 5;
    d.speed = 1.4 + Math.random() * 0.8;
    d.alpha = 0.06 + Math.random() * 0.14;
    m.scale.x = d.len;
    m.position.set(anywhere ? -60 + Math.random() * 100 : behind ? -69 + Math.random() * 30 : 40 + Math.random() * 30, 0.6 + Math.random() * 7, -12 + Math.random() * 22);
  }

  heartBurst(origin, n = 3) {
    for (let k = 0; k < n; k++) {
      const m = this.hearts.find((h) => !h.visible);
      if (!m) return;
      const d = m.userData;
      m.visible = true;
      d.life = -k * 0.25;
      d.max = 2.4 + Math.random() * 0.6;
      d.size = 0.22 + Math.random() * 0.14;
      d.spin = (Math.random() - 0.5) * 3;
      m.position.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0, (Math.random() - 0.5) * 0.8));
      d.v.set(-1.2 - Math.random() * 1.0, 1.4 + Math.random() * 0.6, 0.3 + Math.random() * 0.6);
      m.scale.setScalar(0.001);
      m.material.opacity = 1;
    }
  }

  update(dt, speed, t) {
    const sp = speed;
    const asp = Math.abs(speed);

    // exhaust
    this.puffT -= dt;
    if (this.puffT <= 0 && asp > 0.5) {
      this.puffT = 0.05 + Math.random() * 0.04;
      const m = this.puffs[this.puffIdx++ % this.puffs.length];
      const d = m.userData;
      this.scooter.body.localToWorld(m.position.copy(SEAT.exhaust));
      d.life = 0;
      d.max = 0.9 + Math.random() * 0.5;
      d.v.set(-sp * 0.45 - Math.sign(sp) * Math.random() * 2, 0.5 + Math.random() * 0.6, 0.4 + Math.random() * 0.6);
      m.visible = true;
    }
    for (const m of this.puffs) {
      if (!m.visible) continue;
      const d = m.userData;
      d.life += dt;
      const k = d.life / d.max;
      if (k >= 1) { m.visible = false; continue; }
      m.position.addScaledVector(d.v, dt);
      d.v.multiplyScalar(1 - 1.2 * dt);
      m.scale.setScalar(0.18 + k * 1.1);
      m.material.opacity = 0.16 * (1 - k) * Math.min(1, k * 8);
    }

    // streaks
    const vis = Math.min(1, asp / 18);
    for (const m of this.streaks) {
      const d = m.userData;
      m.position.x -= sp * d.speed * dt;
      if (m.position.x < -70) this.resetStreak(m, false);
      else if (m.position.x > 40) this.resetStreak(m, false, true);
      const edge = Math.min(1, (40 - m.position.x) / 20, (m.position.x + 70) / 20);
      m.material.opacity = d.alpha * vis * Math.max(0, edge);
    }

    // hearts
    for (const m of this.hearts) {
      if (!m.visible) continue;
      const d = m.userData;
      d.life += dt;
      if (d.life < 0) continue;
      const k = d.life / d.max;
      if (k >= 1) { m.visible = false; continue; }
      m.position.addScaledVector(d.v, dt);
      m.position.x += Math.sin(t * 3 + d.spin * 5) * 0.4 * dt;
      d.v.y *= 1 - 0.35 * dt;
      const pop = k < 0.15 ? THREE.MathUtils.smoothstep(k, 0, 0.15) * 1.25 : 1.25 - 0.25 * Math.min(1, (k - 0.15) / 0.2);
      m.scale.setScalar(d.size * pop);
      m.rotation.set(0.15 * Math.sin(t * 2), Math.PI * 0.35 + d.spin * d.life * 0.4 + Math.sin(t * 2.5) * 0.4, Math.sin(t * 3 + d.spin) * 0.25);
      m.material.opacity = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
    }
  }
}
