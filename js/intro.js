/* ==========================================================
   Joyride — opening dialogue
   She asks → Yes / No → short chat → "bro to fiancé" title,
   then the "Let's ride" button shows up.
   ========================================================== */
(() => {
  "use strict";

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? Math.min(ms, 400) : ms));

  const body = document.body;
  const live = document.getElementById("intro-live");
  const choices = document.getElementById("intro-choices");
  const yesBtn = choices.querySelector("[data-answer='yes']");
  const noBtn = choices.querySelector("[data-answer='no']");
  const title = document.getElementById("intro-title");
  const bubbles = {
    girl: document.querySelector("[data-say='girl']"),
    boy: document.querySelector("[data-say='boy']"),
  };

  /* Show a line in a speaker's bubble (replaces what was there). */
  function say(who, text, mood = "") {
    const b = bubbles[who];
    const t = b.querySelector(".say-text");
    b.classList.remove("on", "angry");
    void b.offsetWidth;                 // restart the pop animation
    t.textContent = text;
    if (mood) b.classList.add(mood);
    b.classList.add("on");
    live.textContent = (who === "girl" ? "She says: " : "He says: ") + text;
  }
  function hush(who) { bubbles[who].classList.remove("on", "angry"); }

  async function start() {
    body.classList.add("intro");
    await wait(900);
    say("girl", "Hey Mustansir, do you want to see a surprise I made for you?");
    await wait(700);
    choices.classList.add("on");
    yesBtn.focus({ preventScroll: true });
  }

  noBtn.addEventListener("click", () => {
    // both buttons stay; only "Yes" moves the story on
    say("girl", "Maar khaavo che? Chup chap yes par click kar.", "angry");
    yesBtn.classList.add("only");
  });

  let started = false;
  yesBtn.addEventListener("click", async () => {
    if (started) return;
    started = true;
    choices.classList.remove("on");

    say("girl", "Let's start!");
    await wait(1700);
    hush("girl");
    await wait(250);
    say("boy", "hey ssup");
    await wait(1700);
    hush("boy");
    await wait(250);
    say("girl", "ocm bro");
    await wait(1900);
    hush("girl");
    await wait(400);

    title.classList.add("on");
    live.textContent = title.textContent;
    await wait(2200);
    body.classList.remove("intro");     // reveals "Let's ride"
  });

  start();
})();
