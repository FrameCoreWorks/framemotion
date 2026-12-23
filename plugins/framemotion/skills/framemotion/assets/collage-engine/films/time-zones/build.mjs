#!/usr/bin/env node
/**
 * FrameMotion's demo engraving reel on the bundled collage kit: "Why noon moves" (9:16, about 14 s).
 * Original FrameCore Works film (Apache-2.0) written on prakhar2603/collage-skill's kit (MIT), the same way as
 * upstream's examples/sunset: every entrance is timed from transcript.json (word, start, end), so a piece lands on
 * the word that names it. The demo has no voice: its word times are written by hand at a natural speaking pace;
 * a real film takes them from the user's voice (see the engine README).
 *
 * The collage builder copies this folder to film/ and the kit to kit/ in a temporary folder and runs
 * `node build.mjs`, which writes index.html and sfx.json. Settings arrive as JSON in FRAMEMOTION_PARAMS:
 * layers_off turns layers off for a layer check (type, cutouts, paper, boil).
 *
 * Facts on screen: the Earth turns 360 degrees in about 24 hours, so 15 degrees an hour; when it is noon on one
 * meridian it is midnight on the opposite one (180 degrees away). Pieces: CC0 photographs from The Met (see
 * CREDITS.txt), resized.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { HELPERS, route } from "../kit/collage-kit.mjs";
import { RFONTS, RCSS, RDEFS, RPAL, ground, sticker, ransom, circle, half, grid, news, strip, doodle, RHELPERS, reseed } from "../kit/ransom-kit.mjs";

const PARAMS = JSON.parse(process.env.FRAMEMOTION_PARAMS || "{}");
const OFF = new Set(PARAMS.layers_off || []);
const on = (layer, text) => (OFF.has(layer) ? "" : text);

/* Plan and blocking: the words with their times, the beats, the film's length (a 1.3 s hold after the last word). */
const W = JSON.parse(readFileSync(new URL("./transcript.json", import.meta.url), "utf8")).map((x) => ({ w: x.text, T: x.start, TE: x.end }));
const DUR = +(W.at(-1).TE + 1.3).toFixed(2);
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9']/g, "");
const f2 = (x) => (+x).toFixed(2);
const T = (word, n = 1) => { let c = 0; for (const w of W) if (norm(w.w) === word && ++c === n) return +w.T.toFixed(2); throw new Error("no word " + word + " #" + n); };
const SFX = []; const sfx = (t, f, g = 0.5) => { if (!OFF.has("sound")) SFX.push([+(+t).toFixed(3), f, g]); return ""; };
reseed(41);

const A = { noon: T("noon"), here: T("here"), midnight: T("midnight"), far: T("far") };
const B = { the: T("the", 2), earth: T("earth"), turns: T("turns"), fifteen: T("fifteen"), degrees: T("degrees"), every: T("every"), hour: T("hour") };
const C = { so: T("so"), hour: T("hour", 2), somewhere: T("somewhere"), noon: T("noon", 2) };

const IMG = (n) => `assets/img/${n}.png`;
const piece = (html) => on("cutouts", html);
const paper = (html) => on("paper", html);
const type = (html) => on("type", html);

/* Safe area for 9:16 (Instagram and TikTok cover the rest): every word and hero inside x 60 to 1020, y 230 to 1450. */
const html = `<!doctype html>
<html lang="en" data-resolution="portrait"><head><meta charset="UTF-8" /><meta name="viewport" content="width=1080, height=1920" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
${RFONTS}
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1080px; height: 1920px; overflow: hidden; background: ${RPAL.paper}; }
  ${RCSS}
  .sheet { position: absolute; inset: 0; overflow: hidden; }
  /* Colour shapes are torn from thick paper: a rough edge with its white core showing, fibres, a shadow on the sheet. */
  #cA, #cB, #hC, [id^="m"].rk-shape { filter: url(#torn); }
  svg.paths { position: absolute; left: 0; top: 0; }
</style></head><body>
${RDEFS}
<svg width="0" height="0" style="position:absolute"><filter id="torn" x="-12%" y="-12%" width="124%" height="128%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="4" seed="7" result="tear"/>
  <feDisplacementMap in="SourceGraphic" in2="tear" scale="26" xChannelSelector="R" yChannelSelector="G" result="face"/>
  <feMorphology in="SourceAlpha" operator="dilate" radius="7" result="wide"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" seed="19" result="tear2"/>
  <feDisplacementMap in="wide" in2="tear2" scale="24" xChannelSelector="G" yChannelSelector="R" result="coreShape"/>
  <feFlood flood-color="#f5f0e6"/><feComposite in2="coreShape" operator="in" result="core"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.035 0.05" numOctaves="4" seed="3" result="fibre"/>
  <feDiffuseLighting in="fibre" surfaceScale="2.5" diffuseConstant="1.12" lighting-color="#ffffff" result="relief"><feDistantLight azimuth="235" elevation="62"/></feDiffuseLighting>
  <feMerge result="sheet"><feMergeNode in="core"/><feMergeNode in="face"/></feMerge>
  <feBlend in="relief" in2="sheet" mode="multiply"/><feComposite in2="sheet" operator="in" result="lit"/>
  <feDropShadow in="sheet" dx="5" dy="13" stdDeviation="11" flood-color="#1a120a" flood-opacity="0.45" result="shade"/>
  <feMerge><feMergeNode in="shade"/><feMergeNode in="lit"/></feMerge>
</filter></svg>
<div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="1080" data-height="1920">
  <div id="film" class="clip" data-start="0" data-duration="${DUR}" data-track-index="0" style="position:absolute; inset:0;">

    <!-- A: when it is noon here, it is midnight on the far side -->
    <div class="sheet" id="sA">${ground("gA", "#D6D2CB")}
      ${paper(news("nA1", 40, 1500, 420, 260, -5) + news("nA2", 700, 140, 340, 200, 6) + grid("gdA", 660, 380, 320, 300))}
      ${circle("cA", 540, 690, 320, RPAL.red)}
      ${piece(sticker("watch", IMG("watch"), 335, 250, 410))}
      ${paper(doodle("kA1", 820, 420, 62, "spark") + doodle("kA2", 170, 470, 50, "bolt") + doodle("kA3", 870, 980, 44, "spark", "#C8302B"))}
      ${type(ransom("wNoon", "NOON", 540, 1070, 150))}
      ${paper(strip("mA", -20, 1270, 1120, 180, "#1E2A4A", -3))}
      ${paper(doodle("kA4", 120, 1270, 48, "spark", "#F3EEE4") + doodle("kA5", 920, 1360, 40, "spark", "#F3EEE4"))}
      ${type(ransom("wMid", "MIDNIGHT", 540, 1305, 100))}
    </div>

    <!-- B: the Earth turns fifteen degrees every hour -->
    <div class="sheet" id="sB">${ground("gB", "#C9D1DC")}
      ${paper(news("nB1", 700, 1520, 380, 260, 5) + grid("gdB", 60, 250, 300, 320))}
      ${circle("cB", 540, 860, 400, RPAL.blue)}
      ${piece(sticker("globe", IMG("globe"), 250, 590, 580))}
      <svg class="paths" width="1080" height="1920">${route("rB", "M150 1060 C 140 380, 940 380, 930 1060")}</svg>
      ${paper(doodle("kB1", 880, 520, 58, "spark") + doodle("kB2", 120, 760, 50, "bolt", "#F3EEE4") + doodle("kB3", 900, 1180, 44, "ring"))}
      ${type(ransom("w15", "15°", 540, 300, 150))}
      ${type(ransom("wHour", "EVERY HOUR", 540, 1330, 84))}
    </div>

    <!-- C: so every hour, somewhere new gets its noon -->
    <div class="sheet" id="sC">${ground("gC", "#E79A62")}
      ${paper(news("nC1", 20, 170, 360, 230, -6) + grid("gdC", 700, 1320, 320, 280))}
      ${half("hC", 540, 1200, 430, RPAL.yellow)}
      ${piece(sticker("globe2", IMG("globe"), 90, 760, 420))}
      ${piece(sticker("watch2", IMG("watch"), 600, 660, 360))}
      ${paper(doodle("kC1", 520, 760, 60, "spark", "#F3EEE4") + doodle("kC2", 930, 640, 46, "bolt") + doodle("kC3", 80, 700, 44, "spark"))}
      ${type(ransom("wNew", "NEW", 540, 330, 130))}
      ${type(ransom("wNoon2", "NOON", 540, 520, 170))}
    </div>
  </div>
</div>
<script>
  window.__timelines = window.__timelines || {};
  gsap.config({ force3D: true });
  const tl = gsap.timeline({ paused: true });
  ${HELPERS}
  ${RHELPERS}
  const has = (sel) => document.querySelector(sel) !== null;
  const sheetUp = (sel, at) => tl.fromTo(sel, { yPercent: 100 }, { yPercent: 0, duration: 0.45, ease: sm("power3.inOut", 0.45), immediateRender: true }, at);
  const sheetX = (sel, at) => tl.fromTo(sel, { xPercent: 100 }, { xPercent: 0, duration: 0.45, ease: sm("power3.inOut", 0.45), immediateRender: true }, at);

  /* A */
  ["#nA1", "#nA2", "#gdA"].filter(has).forEach((s) => tl.set(s, { opacity: 1 }, 0));
  shapeIn("#cA", 0.02, 0.5);${sfx(0.02, "paper-flick", 0.5)}
  if (has("#watch")) { enter("#watch", 0.12, { y: -900, rotation: -12 }, 0.55);${sfx(0.15, "paper-slide", 0.6)}
    tl.fromTo("#watch", { rotation: 0 }, { rotation: 7, duration: ${f2(B.the - 0.7)}, ease: "none", immediateRender: false }, 0.7); }
  if (has("#kA1")) { pop("#kA1", 0.5, -20); pop("#kA2", 0.7, 15); pop("#kA3", ${f2(A.here)}, 10); }
  if (has("#wNoon")) { ransomIn("#wNoon", ${f2(A.noon - 0.05)}, 0.07);${sfx(A.noon, "paper-tap", 0.7)} }
  if (has("#mA")) { enter("#mA", ${f2(A.midnight - 0.35)}, { x: 1200 }, 0.45);${sfx(A.midnight - 0.3, "paper-slide", 0.5)}
    pop("#kA4", ${f2(A.far)}, -10); pop("#kA5", ${f2(A.far + 0.2)}, 12); }
  if (has("#wMid")) { ransomIn("#wMid", ${f2(A.midnight - 0.05)}, 0.05);${sfx(A.midnight, "paper-tap", 0.7)} }

  /* B */
  sheetUp("#sB", ${f2(B.the - 0.3)});${sfx(B.the - 0.3, "whoosh", 0.5)}
  ["#nB1", "#gdB"].filter(has).forEach((s) => tl.set(s, { opacity: 1 }, ${f2(B.the - 0.3)}));
  shapeIn("#cB", ${f2(B.the - 0.05)}, 0.5);
  if (has("#globe")) { enter("#globe", ${f2(B.earth - 0.1)}, { y: 1000, rotation: -10 }, 0.55);${sfx(B.earth, "paper-slide", 0.6)}
    tl.fromTo("#globe", { rotation: 0 }, { rotation: 15, duration: ${f2(B.hour - B.turns + 0.4)}, ease: "power1.inOut", immediateRender: false }, ${f2(B.turns)}); }
  tl.set("#rB", { opacity: 1 }, 0); drawRoute("rB", ${f2(B.turns)}, ${f2(B.degrees - B.turns + 0.3)});${sfx(B.turns, "marker", 0.5)}
  if (has("#kB1")) { pop("#kB1", ${f2(B.turns + 0.2)}, 15); pop("#kB2", ${f2(B.degrees)}, -15); pop("#kB3", ${f2(B.hour + 0.2)}, 10); }
  if (has("#w15")) { ransomIn("#w15", ${f2(B.fifteen - 0.05)}, 0.08);${sfx(B.fifteen, "paper-tap", 0.8)} }
  if (has("#wHour")) { ransomIn("#wHour", ${f2(B.every - 0.05)}, 0.05);${sfx(B.every, "paper-tap", 0.6)} }

  /* C */
  sheetX("#sC", ${f2(C.so - 0.3)});${sfx(C.so - 0.3, "whoosh", 0.5)}
  ["#nC1", "#gdC"].filter(has).forEach((s) => tl.set(s, { opacity: 1 }, ${f2(C.so - 0.3)}));
  shapeIn("#hC", ${f2(C.so - 0.05)}, 0.55);
  if (has("#globe2")) { enter("#globe2", ${f2(C.so + 0.1)}, { x: -700, rotation: -14 }, 0.5);${sfx(C.so + 0.15, "paper-slide", 0.6)}
    enter("#watch2", ${f2(C.hour)}, { x: 700, rotation: 16 }, 0.5);${sfx(C.hour + 0.05, "paper-slide", 0.5)}
    tl.fromTo("#watch2", { rotation: 0 }, { rotation: -6, duration: ${f2(DUR - C.hour - 0.5)}, ease: "none", immediateRender: false }, ${f2(C.hour + 0.5)}); }
  if (has("#kC1")) { pop("#kC1", ${f2(C.somewhere)}, -15); pop("#kC2", ${f2(C.somewhere + 0.25)}, 10); pop("#kC3", ${f2(C.noon + 0.3)}, 15); }
  if (has("#wNew")) { ransomIn("#wNew", ${f2(C.somewhere + 0.1)}, 0.07);${sfx(C.somewhere + 0.15, "paper-tap", 0.6)} }
  if (has("#wNoon2")) { ransomIn("#wNoon2", ${f2(C.noon - 0.05)}, 0.09);${sfx(C.noon, "paper-tap", 0.8)} }

  /* Depth: each sheet pushes in a little while it is on screen (no zoom-out), then holds on the last words. */
  [["#sA", 0, ${f2(B.the)}], ["#sB", ${f2(B.the)}, ${f2(C.so)}], ["#sC", ${f2(C.so)}, ${DUR}]].forEach(([s, a, b]) => tl.fromTo(s, { scale: 1 }, { scale: 1.05, transformOrigin: "50% 47%", duration: b - a + 0.4, ease: "none", immediateRender: false }, a));
  ${on("boil", `boil(${DUR});`)}
  tl.set({}, {}, ${DUR});
  window.__timelines["main"] = tl;
</script></body></html>`;
const neg = html.match(/\}, -[0-9.]+\)/g); if (neg) throw new Error("tween scheduled before 0s: " + neg.join(" "));
writeFileSync(new URL("./index.html", import.meta.url), html);
writeFileSync(new URL("./sfx.json", import.meta.url), JSON.stringify(SFX));
