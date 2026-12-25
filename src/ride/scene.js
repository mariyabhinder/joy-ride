/* ==========================================================
   Ride scene — renderer, light, camera work, riders' acting
   ========================================================== */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { World } from "./world.js";
import { buildScooter, SEAT, WHEEL_R } from "./scooter.js";
import { buildBoy, buildGirl } from "./minifig.js";
import { Effects } from "./fx.js";
import { ThoughtBubble } from "./thought.js";
import { STORY } from "./story.js";

const PAINT = {
  red: new THREE.Color("#D4161E"), redDark: new THREE.Color("#9E0F15"),
  black: new THREE.Color("#18181b"), blackDark: new THREE.Color("#0b0b0d"),
};
const END_HOLD = 3.5;       // seconds the last line shows before the scooter pulls up for good

const CRUISE = 20;          // studs per second (~28 km/h at minifig scale)
const REVERSE = CRUISE;     // backing up is just as quick
const ACCEL = 8;            // studs/s² pulling away (0 → cruise in ~3 s)
const BRAKE = 13;           // studs/s² slowing down / stopping
const KMH = 1.4;            // studs/s -> km/h shown on the HUD
const BOY_LEG = 0.87;       // leg angle forward (rad)
const GIRL_LEG = 0.8;

const ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));

/** Brute-force aim of a minifig arm so its hand lands near a world-space target */
function aimArm(arm, target, { rx = [-Math.PI, 0.6], rz = [0, 0] } = {}) {
  const hand = arm.userData.hand;
  const p = new THREE.Vector3();
  let best = { d: Infinity, x: 0, z: 0 };
  const stepsX = 90, stepsZ = rz[0] === rz[1] ? 1 : 30;
  for (let i = 0; i <= stepsX; i++) {
    for (let j = 0; j < stepsZ; j++) {
      arm.rotation.x = rx[0] + ((rx[1] - rx[0]) * i) / stepsX;
      arm.rotation.z = stepsZ === 1 ? rz[0] : rz[0] + ((rz[1] - rz[0]) * j) / (stepsZ - 1);
      arm.updateMatrixWorld(true);
      hand.localToWorld(p.set(0, -0.2, 0.02));
      const d = p.distanceTo(target);
      if (d < best.d) best = { d, x: arm.rotation.x, z: arm.rotation.z };
    }
  }
  arm.rotation.x = best.x;
  arm.rotation.z = best.z;
  return best;
}

export class RideScene {
  constructor(container, { onReady, preserveDrawingBuffer = false } = {}) {
    this.container = container;
    this.reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ---- renderer ---- */
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", preserveDrawingBuffer });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.className = "ride-canvas";
    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    /* ---- scene, environment, fog ---- */
    const scene = new THREE.Scene();
    this.scene = scene;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;
    scene.fog = new THREE.Fog("#cfe8fb", 90, 330);

    /* ---- light ---- */
    scene.add(new THREE.HemisphereLight("#cfe9ff", "#5c8a43", 0.9));
    const sun = new THREE.DirectionalLight("#fff1d6", 2.7);
    sun.position.set(26, 40, 30);
    sun.target.position.set(-6, 0, -2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    const sc = sun.shadow.camera;
    sc.left = -40; sc.right = 40; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 140;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    scene.add(sun, sun.target);
    this.sun = sun;
    const rim = new THREE.DirectionalLight("#ffd9b0", 0.7);   // warm back rim on the riders
    rim.position.set(-30, 18, -25);
    scene.add(rim);

    /* ---- camera ---- */
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 2000);
    this.camTarget = new THREE.Vector3(-0.6, 3.1, 0);

    /* ---- world + scooter + riders ---- */
    this.world = new World(scene);
    const scooter = buildScooter();
    this.scooter = scooter;
    scene.add(scooter.root);

    const boy = buildBoy();
    this.boy = boy;
    scooter.body.add(boy.root);
    boy.root.rotation.y = Math.PI / 2;
    boy.root.position.set(SEAT.boy.x, SEAT.boy.y + 0.49 * Math.sin(BOY_LEG) - 0.05, 0);
    boy.legL.rotation.x = boy.legR.rotation.x = -BOY_LEG;
    boy.upper.rotation.x = 0.15;
    boy.root.updateMatrixWorld(true);
    for (const arm of [boy.armL, boy.armR]) {
      const side = Math.sign(arm.position.x);          // local +x = world -z
      aimArm(arm, SEAT.grips.clone().setZ(-side * SEAT.grips.z).add(new THREE.Vector3(0, 0.05, 0)));
    }
    boy.armBase = { l: boy.armL.rotation.x, r: boy.armR.rotation.x };

    const girl = buildGirl();
    this.girl = girl;
    scooter.body.add(girl.root);
    girl.root.position.set(SEAT.girl.x, SEAT.girl.y + 0.49 * Math.sin(GIRL_LEG) - 0.05, 0.32);
    girl.legL.rotation.x = girl.legR.rotation.x = -GIRL_LEG;
    girl.legL.rotation.y = 0.05; girl.legR.rotation.y = -0.05;
    girl.upper.rotation.z = 0.05;     // leans a touch towards him
    girl.root.updateMatrixWorld(true);
    // front arm (local +x, towards him) wraps round his waist; back arm rests on her lap
    this.girlHug = aimArm(girl.armL, new THREE.Vector3(-0.15, 3.85, 0.9), { rx: [-1.6, 0.2], rz: [-0.2, 1.3] });
    girl.armBase = { lx: girl.armL.rotation.x, lz: girl.armL.rotation.z };
    girl.armR.rotation.x = -0.3;
    girl.armR.rotation.z = -0.12;

    this.effects = new Effects(scene, scooter);
    this.thought = new ThoughtBubble(container);

    /* ---- state ---- */
    this.t = 0;
    this.speed = 0;
    this.drive = 0;          // -1 reverse, 0 paused/idle, 1 forward
    this.driveT = 0;         // seconds since the last gear change
    this.running = false;
    this.last = 0;
    this.spring = { y: 0, v: 0, p: 0, pv: 0 };
    this.rider = { y: 0, v: 0 };
    this.nextBump = 2;
    this.nextHeart = 5;
    this.blink = { boy: 2, girl: 3.1 };
    this.acts = { boyLook: 0, boyLookTarget: 0, nextBoyLook: 6 };
    this.drag = { active: false, x: 0, y: 0, yaw: 0, pitch: 0 };
    this._v = new THREE.Vector3();
    this._q = new THREE.Quaternion();

    this.bindInput();
    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.loop = this.loop.bind(this);
    renderer.compile(scene, this.camera);
    if (onReady) onReady();
  }

  bindInput() {
    const el = this.renderer.domElement;
    el.addEventListener("pointerdown", (e) => {
      this.drag.active = true; this.drag.x = e.clientX; this.drag.y = e.clientY;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener("pointermove", (e) => {
      if (!this.drag.active) return;
      this.drag.yaw += (e.clientX - this.drag.x) * 0.006;
      this.drag.pitch += (e.clientY - this.drag.y) * 0.01;
      this.drag.yaw = THREE.MathUtils.clamp(this.drag.yaw, -1.4, 1.4);
      this.drag.pitch = THREE.MathUtils.clamp(this.drag.pitch, -1.5, 4);
      this.drag.x = e.clientX; this.drag.y = e.clientY;
    });
    const end = () => { this.drag.active = false; };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // keep the riders framed on tall phones
    this.camera.fov = w / h < 0.9 ? 48 : 34;
    this.camera.updateProjectionMatrix();
  }

  /** -1 = reverse, 0 = pause (brake to a stop), 1 = forward */
  setDrive(dir) {
    dir = Math.sign(dir) || 0;
    if (this.finished && dir > 0) dir = 0;   // the story is over: no further forward, reverse still allowed
    if (dir === this.drive) return;
    this.drive = dir;
    this.driveT = 0;
  }

  /** speed in km/h (negative when reversing), for the HUD */
  get kmh() { return this.speed * KMH; }

  start() {
    if (this.running) return;
    this.running = true;
    this.t = 0;
    this.speed = 0;
    this.drive = 0;
    this.driveT = 0;
    this.acc = 0;
    this.finished = false;
    this.endT = 0;
    this.world.milestones.reset(this.world.dist);
    this.thought.reset();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  dispose() {
    this.stop();
    this.ro.disconnect();
    this.thought.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  loop(now) {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);
    const raw = Math.max((now - this.last) / 1000, 0);
    const dt = Math.min(raw, 1 / 20);
    this.last = now;
    this.adaptQuality(raw);
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  /** Step quality down on slow devices: resolution first, then shadow detail */
  adaptQuality(frameSec) {
    const q = this.quality || (this.quality = { level: 0, sum: 0, n: 0 });
    if (q.level >= 3 || frameSec <= 0 || frameSec > 1) return;   // skip tab-switch gaps
    q.sum += frameSec; q.n++;
    if (q.n < 45) return;
    const avg = q.sum / q.n;
    q.sum = 0; q.n = 0;
    if (avg < 1 / 40) return;                                      // smooth enough
    q.level++;
    const r = this.renderer;
    if (q.level === 1) r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    if (q.level === 2) {
      r.setPixelRatio(1);
      this.sun.shadow.mapSize.set(2048, 2048);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    if (q.level === 3) r.setPixelRatio(0.75);
    this.resize();
  }

  /** advance the simulation (also used for offline renders) */
  update(dt) {
    this.t += dt;
    const t = this.t;

    /* ---- throttle: idle until the player picks a gear ---- */
    // Speed follows the gear with limited, smoothed acceleration, so it never
    // jumps — re-pressing or switching direction just keeps rolling smoothly.
    this.driveT += dt;
    const target = this.drive > 0 ? CRUISE : this.drive < 0 ? -REVERSE : 0;
    const gap = target - this.speed;
    const slowing = Math.abs(target) < Math.abs(this.speed) || target * this.speed < 0;
    const lim = slowing ? BRAKE : ACCEL;
    const want = THREE.MathUtils.clamp(gap * 1.6, -lim, lim);
    this.acc = damp(this.acc || 0, want, 5, dt);          // ease into and out of the push
    const before = this.speed;
    this.speed += this.acc * dt;
    // coming to rest: settle exactly at zero instead of creeping past it
    if (this.drive === 0 && (before * this.speed < 0 || Math.abs(this.speed) < 0.02)) { this.speed = 0; this.acc = 0; }
    const speed = this.speed;
    const aspeed = Math.abs(speed);
    this.world.update(dt, speed, this.camera);

    /* ---- wheels ---- */
    for (const w of this.scooter.wheels) w.rotation.z -= (speed / WHEEL_R) * dt;

    /* ---- suspension: spring + road texture + occasional bump ---- */
    const s = this.spring;
    this.nextBump -= dt;
    if (this.nextBump <= 0 && aspeed > 8) {
      s.v += 0.9 + Math.random() * 0.6;
      s.pv += (Math.random() < 0.5 ? 1 : -1) * 0.5;
      this.rider.v += 0.4;
      this.nextBump = 2.5 + Math.random() * 3.5;
    }
    s.v += (-120 * s.y - 9 * s.v) * dt; s.y += s.v * dt;
    s.pv += (-90 * s.p - 8 * s.pv) * dt; s.p += s.pv * dt;
    // engine idles with a small shudder even when standing still
    const vib = Math.max(0.35, aspeed / CRUISE) * (0.012 * Math.sin(t * 31) + 0.008 * Math.sin(t * 47 + 1));
    const body = this.scooter.body;
    body.position.y = s.y * 0.06 + vib + 0.02 * Math.sin(t * 2.1) * (aspeed / CRUISE);
    body.rotation.z = s.p * 0.02 + 0.004 * Math.sin(t * 1.7) - this.acc * 0.0045;
    // gentle lean + steering wiggle as if tracking the lane
    const lean = (0.025 * Math.sin(t * 0.55) + 0.01 * Math.sin(t * 1.3)) * Math.min(1, aspeed / 6);
    this.scooter.root.rotation.x = -lean;
    this.scooter.steer.rotation.y = lean * 1.6;
    this.scooter.root.position.z = 0.25 * Math.sin(t * 0.55 - 0.8);

    /* ---- riders: secondary motion lags the body ---- */
    const r = this.rider;
    r.v += (-70 * r.y - 7 * r.v - s.v * 0.9) * dt; r.y += r.v * dt;
    const boy = this.boy, girl = this.girl;
    boy.upper.rotation.x = 0.15 + r.y * 0.04 + this.acc * -0.009;
    boy.head.rotation.x = -0.05 - r.y * 0.06;
    girl.upper.rotation.x = r.y * 0.04;
    girl.head.rotation.z = -r.y * 0.05;

    /* ---- acting ---- */
    const a = this.acts;
    a.nextBoyLook -= dt;
    if (a.nextBoyLook <= 0) {
      a.boyLookTarget = a.boyLookTarget === 0 ? -0.95 : 0;     // glance back at her, then back to the road
      a.nextBoyLook = a.boyLookTarget === 0 ? 5 + Math.random() * 5 : 1.6 + Math.random();
      if (a.boyLookTarget !== 0) this.nextHeart = Math.min(this.nextHeart, 0.6);
    }
    // backing up: he looks over his shoulder
    a.boyLook = damp(a.boyLook, this.drive < 0 ? -1.25 : a.boyLookTarget, 5, dt);
    boy.head.rotation.y = a.boyLook + 0.04 * Math.sin(t * 0.9);

    // girl: sits still with her hand on her lap, watches the road, leans her head towards him
    const gHead = 0.55 + 0.12 * Math.sin(t * 0.7);
    girl.head.rotation.y = damp(girl.head.rotation.y, gHead + (a.boyLook < -0.5 ? 0.3 : 0), 4, dt);
    girl.armL.rotation.x = girl.armBase.lx + r.y * 0.03;

    // blinking
    for (const [key, fig] of [["boy", boy], ["girl", girl]]) {
      this.blink[key] -= dt;
      if (this.blink[key] < 0) fig.blink(true);
      if (this.blink[key] < -0.12) { fig.blink(false); this.blink[key] = 2 + Math.random() * 3.5; }
    }

    // hair + bow in the wind
    const windStrength = 0.25 + 0.75 * (aspeed / CRUISE);
    girl.head.getWorldQuaternion(this._q).invert();
    const wind = this._v.set(-1.15 * windStrength, 0.05, 0).applyQuaternion(this._q);
    girl.flowHair.update(t, wind);
    girl.bowTails.forEach((tail, i) => {
      tail.rotation.x = 0.4 * windStrength + 0.25 * Math.sin(t * 17 + i * 1.7) * windStrength;
      tail.rotation.z = (i ? -0.35 : 0.35) + 0.15 * Math.sin(t * 13 + i);
    });

    // hearts when they share a look
    this.nextHeart -= dt;
    if (this.nextHeart <= 0 && t > 3) {
      const p = new THREE.Vector3(-0.9, 6.1, 0.4);
      body.localToWorld(p);
      this.effects.heartBurst(p, 3);
      this.nextHeart = 7 + Math.random() * 5;
    }
    this.effects.update(dt, speed, t);

    /* ---- camera: slow cinematic orbit + user drag, eased intro ---- */
    const intro = ease(t / 4.5);
    const cyc = this.reduced ? 0 : 1;
    const theta = THREE.MathUtils.lerp(0.25, 0.95 + 0.5 * Math.sin(t * (Math.PI * 2) / 30) * cyc, intro) + this.drag.yaw;
    const radius = THREE.MathUtils.lerp(13, 16 + 2 * Math.sin(t * (Math.PI * 2) / 21) * cyc, intro);
    const height = THREE.MathUtils.lerp(3.3, 4.4 + 1.3 * Math.sin(t * (Math.PI * 2) / 26 + 1) * cyc, intro) + this.drag.pitch;
    if (!this.drag.active) {
      this.drag.yaw = damp(this.drag.yaw, 0, 0.5, dt);
      this.drag.pitch = damp(this.drag.pitch, 0, 0.5, dt);
    }
    const tgt = this.camTarget;
    tgt.set(-0.4 + 0.8 * Math.cos(theta), THREE.MathUtils.lerp(3.75, 3.2, intro), this.scooter.root.position.z * 0.5);
    const shake = this.reduced ? 0 : 0.012 * (aspeed / CRUISE);
    this.camera.position.set(
      tgt.x + Math.cos(theta) * radius + Math.sin(t * 23) * shake,
      height + Math.sin(t * 29) * shake,
      tgt.z + Math.sin(theta) * radius,
    );
    this.camera.lookAt(tgt);

    /* ---- her thoughts, tied to the road; a little heart burst at each new year ---- */
    this.camera.updateMatrixWorld();
    const road = this.world.milestones.rel(this.world.dist);
    if (this.thought.update(road, t, dt, girl.head, this.camera)) {
      const p = new THREE.Vector3(-0.9, 6.1, 0.4);
      body.localToWorld(p);
      this.effects.heartBurst(p, 5);
    }

    /* ---- from 2026 on the scooter is painted black (eases over ~1s, both ways) ---- */
    {
      const line = STORY.lines[Math.max(0, this.thought.index)];
      const black = line && line.year >= 2026;
      const k = 1 - Math.exp(-dt * 3);
      this.scooter.paint.color.lerp(black ? PAINT.black : PAINT.red, k);
      this.scooter.paintDark.color.lerp(black ? PAINT.blackDark : PAINT.redDark, k);
    }

    /* ---- the end: once the last line has been up a few seconds, brake to a stop ---- */
    if (this.finished && this.thought.index < STORY.lines.length - 1) {
      // reversed back into the story: forward is allowed again (and the ending replays)
      this.finished = false;
      this.endT = 0;
    }
    if (!this.finished) {
      const onLast = this.thought.shown && this.thought.index === STORY.lines.length - 1;
      this.endT = onLast ? this.endT + dt : 0;
      if (this.endT >= END_HOLD) {
        this.finished = true;
        this.drive = 0;
        this.driveT = 0;
        const p = new THREE.Vector3(-0.9, 6.1, 0.4);
        body.localToWorld(p);
        this.effects.heartBurst(p, 8);
      }
    }
  }
}
