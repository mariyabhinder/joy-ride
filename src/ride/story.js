/* ==========================================================
   The story she thinks while they ride.
   Each chapter starts at its year's milestone stone; every line
   gets a stretch of road long enough to read it at cruise speed,
   so the stones are spaced by how much there is to say.
   ========================================================== */

export const CRUISE_STUDS = 20;   // keep in step with CRUISE in scene.js
const SEC_BASE = 0.7;             // seconds every line stays, plus…
const SEC_PER_WORD = 0.19;        // …average reading time (~315 words a minute)
export const STONE_LEAD = 10;     // a chapter's first line appears this far before its stone

export const CHAPTERS = [
  {
    year: 2022,
    lines: [
      "I still remember our first ride in Ramadan. I felt so happy after coming back home.",
      "And in the next ride you proposed me 🙈. I still get butterflies thinking about that day.",
      "Our college meetups, our “assignment” meetups, our “book lawani che” meetups… every ride with you has been filled with memories and excitement.",
      "I would never miss a chance to go on a ride with you 😁",
    ],
  },
  {
    year: 2023,
    lines: [
      "We entered 2023 together. We started getting more close, started understanding each other, built care and affection towards each other.",
      "We were young, madly in love and trying the best to make everything work out 🥰",
      "Then came December 2023, you invited me to your house. I was so nervous, but your family made me feel so comfortable.",
      "I just had the thought at that time that if we get married, I will be coming into such a loving family.",
      "That day, I got that confidence and assurance about our relationship, and my love for you grew deeper and stronger ❤️",
    ],
  },
  {
    year: 2024,
    lines: [
      "Now we entered the significant year of our life, “2024”. It was an entire roller coaster ride with you.",
      "We went on our usual dates, met often, but the meetings in November brought a big change in our life.",
      "Everyone noticed us hanging out frequently, teased us in front of our mom and dad.",
      "Then came 27th November, my second propose day 🙈. I was totally unaware of the question waiting for me, I took it as a normal date for us.",
      "Then you held my hand and slowly asked a big question: “Mariyah, tu mara sathe nisbat karse?”",
      "My heart skipped a beat, my stomach was filled with butterflies, I was dancing inside. That feeling can't be put into words.",
      "That night I just couldn't stop thinking about that date 🦋",
      "Now our families got involved, I came to your house, the date got fixed and we reached the second milestone of our life.",
      "2 years ago, today, you came to my house asking for my hand, all dressed up, saying sweet lines for me.",
      "The atmosphere was filled with love, laughter and fun. I got my ring, you got me (you won) 💍",
    ],
  },
  {
    year: 2025,
    lines: [
      "Now entering 2025 as a couple (hehehehe). We went to functions as a couple, everyone teased and I couldn't stop blushing.",
      "2025 was full of ups and downs. We had fights, we had our problems…",
      "…but every time we made sure to fix things, understand each other, adjust sometimes, and at the end come back to each other.",
      "Our first anniversary came. We celebrated it with a cute cake, went out, took pictures and made it to another year filled with memories 🥳",
    ],
  },
  {
    year: 2026,
    lines: [
      "2026 was a year we changed as persons. What remained unchanged was our love for each other.",
      "We basically changed from lovers to Tom and Jerry, continuously teasing, rage baiting and hitting each other.",
      "We had our laughs together, we cried, we remained silent, but every time we were together.",
    ],
  },
  {
    year: 2027,
    lines: [
      "As we enter 2027 together, I want to tell you that we are not perfect, we have our flaws, we have our problems…",
      "…but if we are together, we understand each other. If one is angry, the other can stay calm and listen. We can make our way through all our problems.",
      "This bond should be our power and never a weakness ❤️",
      "Happy Anniversary, My Hot Shot 😘",
      "Let's make 2027 another year filled with endless love, joy, rage baits, and maybe love letters and long paragraphs too.",
      "Let's bring our dating phase again. I LOVE YOU LOADS ❤️",
    ],
  },
];

const words = (s) => s.trim().split(/\s+/).length;

/** Lay the story out along the road: every line gets [start, end) in studs,
 *  every chapter's stone stands STONE_LEAD past its first line. */
function layout() {
  const lines = [];
  const stones = [];
  let x = -STONE_LEAD + 5;          // so the 2022 stone stands right beside the start line
  CHAPTERS.forEach((ch, ci) => {
    stones.push({ year: ch.year, x: x + STONE_LEAD });
    ch.lines.forEach((text, li) => {
      const len = (SEC_BASE + SEC_PER_WORD * words(text)) * CRUISE_STUDS;
      lines.push({ text, year: ch.year, chapter: ci, first: li === 0, start: x, end: x + len });
      x += len;
    });
  });
  return { lines, stones, end: x };
}

export const STORY = layout();

/** index of the line to show at road distance d (clamped to the ends) */
export function lineAt(d) {
  const L = STORY.lines;
  if (d < L[0].start) return 0;
  for (let i = 0; i < L.length; i++) if (d < L[i].end) return i;
  return L.length - 1;
}
