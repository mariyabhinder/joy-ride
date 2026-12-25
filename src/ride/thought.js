/* ==========================================================
   Her thought bubble — a white Lego tile with studs on top,
   floating over her head, trailed by three round studs.
   The line shown is picked by how far down the road they are,
   so pausing holds a line and reversing goes back to the last one.
   ========================================================== */
import * as THREE from "three";
import { STORY, lineAt } from "./story.js";
import { CAPS } from "./milestones.js";

const CHAPTER_COLOR = STORY.stones.map((_, i) => CAPS[i % CAPS.length]);

export class ThoughtBubble {
  constructor(container) {
    this.container = container;
    const el = document.createElement("div");
    el.className = "thought";
    el.setAttribute("aria-live", "polite");
    el.innerHTML = `
      <div class="thought-trail" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="thought-card">
        <span class="thought-year"></span>
        <p class="thought-text"></p>
      </div>`;
    container.appendChild(el);
    this.el = el;
    this.card = el.querySelector(".thought-card");
    this.yearEl = el.querySelector(".thought-year");
    this.textEl = el.querySelector(".thought-text");
    this.dots = [...el.querySelectorAll(".thought-trail i")];
    this.index = -1;
    this.shown = false;
    this.pos = null;           // smoothed bubble position (px)
    this._p = new THREE.Vector3();
  }

  reset() {
    this.index = -1;
    this.pos = null;
    this.el.classList.remove("on");
    this.shown = false;
  }

  /** returns true when a new chapter (year) has just begun going forward */
  update(dist, t, dt, head, camera) {
    let newChapter = false;
    // let the camera intro settle before she starts thinking out loud
    const visible = t > 2.2;
    if (visible !== this.shown) {
      this.shown = visible;
      this.el.classList.toggle("on", visible);
    }

    const i = lineAt(dist);
    if (i !== this.index) {
      const line = STORY.lines[i];
      newChapter = this.index >= 0 && i > this.index && line.first;
      const first = this.index < 0;
      this.index = i;
      this.swap(line, first);
    }

    this.place(head, camera, dt);
    return newChapter;
  }

  swap(line, instant) {
    const apply = () => {
      const c = CHAPTER_COLOR[line.chapter];
      this.card.style.setProperty("--year", c.c);
      this.card.style.setProperty("--year-ink", c.c === "#FFD500" ? "#3a2a00" : "#fff");
      this.yearEl.textContent = line.year;
      this.textEl.textContent = line.text;
      this.card.classList.remove("out");
      this.card.classList.toggle("chapter", line.first);
    };
    clearTimeout(this._swapT);
    if (instant) return apply();
    this.card.classList.add("out");
    this._swapT = setTimeout(apply, 150);
  }

  /** float above her head, kept inside the screen, trail pointing at her */
  place(head, camera, dt) {
    const W = this.container.clientWidth, H = this.container.clientHeight;
    const p = head.getWorldPosition(this._p);
    p.y += 1.15;
    p.project(camera);
    const hx = (p.x * 0.5 + 0.5) * W;
    const hy = (-p.y * 0.5 + 0.5) * H;

    const cw = this.card.offsetWidth, ch = this.card.offsetHeight;
    const margin = 14;
    // bubble sits up and to her side, leaning toward the middle of the screen
    const side = hx < W / 2 ? 1 : -1;
    let x = hx + side * 0.3 * cw;
    let y = hy - 100 - ch / 2;
    x = Math.min(Math.max(x, margin + cw / 2), W - margin - cw / 2);
    // it may rise to the top edge unless it would sit over the Back button / speedometer
    const l = x - cw / 2, r = x + cw / 2;
    const corners = l < 130 || r > W - 190;
    y = Math.max(y, (corners ? (W < 640 ? 76 : 86) : 26) + ch / 2);

    if (!this.pos) this.pos = { x, y };
    const k = 1 - Math.exp(-6 * dt);           // glide, don't jitter with the camera shake
    this.pos.x += (x - this.pos.x) * k;
    this.pos.y += (y - this.pos.y) * k;
    this.card.style.transform = `translate(${(this.pos.x - cw / 2).toFixed(1)}px, ${(this.pos.y - ch / 2).toFixed(1)}px)`;

    // three studs from the bubble's lower edge down to her head
    const edge = cw / 2 - 40;
    const sx = this.pos.x + Math.min(Math.max(hx - this.pos.x, -edge), edge);
    const sy = this.pos.y + ch / 2 + 6;
    this.dots.forEach((d, n) => {
      const f = 0.22 + n * 0.3;
      const dx = sx + (hx - sx) * f, dy = sy + (hy - sy) * f;
      d.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) translate(-50%, -50%)`;
    });
  }

  dispose() {
    clearTimeout(this._swapT);
    this.el.remove();
  }
}
