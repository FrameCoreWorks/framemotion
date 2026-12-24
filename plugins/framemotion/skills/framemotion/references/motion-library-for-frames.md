# Motion (motion.dev) for frame rendering

An optional second timeline library next to [GSAP](gsap-and-threejs-for-frames.md), which stays the default. Reach for it when the user's project already uses Motion (formerly Framer Motion), asks for it, or wants the whole animation stack under an MIT licence. Its springs are set by bounce and duration.

**Version and licence:** `motion@15.0.3`, MIT ([motiondivision/motion](https://github.com/motiondivision/motion)), installed in the film's project at that exact version and never loaded from a CDN at render time. It is not part of the engines package. The paid Motion+ product (premium APIs and examples) has its own terms: copy nothing from it, and do not copy code from the motion.dev example pages, which show no licence. The `npx motion-ai` kit connects a hosted server that serves instructions live, so they cannot be pinned: do not install it for a render.

## The frame clock

Build every animation once, pause it, and let `seek(t)` set its time:

```js
const { animate, stagger } = Motion; // or: import { animate, stagger } from "motion"
const all = [ /* animate(...) calls and sequences */ ];
all.forEach((a) => a.pause());
const seek = (t) => all.forEach((a) => { a.time = t; });
```

- Checked 2026-12-24 with `motion@15.0.3` in Chromium on Linux (DOM and SVG, not the React components): the same pixels forwards, backwards, in a shuffled order and past the end and back. Compare frames the same way for your own film, as the [engine contract](engine-contract.md) asks.
- **No visual state in callbacks** (`onUpdate`, `.then()`): the engine contract's rule. Put every change on the timeline; a scene swap is a very short tween at its time.
- **No unseeded randomness:** draw a random order from a seeded function before building.
- **Live triggers** (`scroll()`, `inView()`, `hover()`, `press()`, drag) have no place in a render.
- React `<motion.*>` components run on their own clock and were not checked: drive values from the frame instead.

## Patterns

**Grid wave from the centre:**

```js
animate(cells, { opacity: [0, 1], scale: [0.5, 1] },
  { duration: 0.5, delay: stagger(0.05, { grid: [columns, rows], from: "center" }) });
```

**Both ends towards the middle** (a row of letters or bars):

```js
const mid = (items.length - 1) / 2;
animate(items, { opacity: [0, 1] }, { delay: (i) => (mid - Math.abs(i - mid)) * 0.03 });
```

**Seeded random order:** `order` is a shuffled list of indexes made with FrameMotion's seeded random.

```js
animate(items, { opacity: [0, 1] }, { delay: (i) => order[i] * 0.03 });
```

**A segment running along a shape** (an SVG `circle` or `path`):

```js
animate(path, { pathLength: [0.25, 0.25], pathOffset: [0, 1] }, { duration: 2, ease: "linear" });
```

**Curtain between two scenes:** a full-frame panel, parked off screen in CSS with `transform: translateX(-100%)`, covers the frame, the scenes swap under it, and it leaves on the other side.

```js
animate([
  [curtain, { x: ["-100%", "0%"] }, { duration: 0.5, at: 0.6 }],
  [sceneA, { opacity: 0 }, { duration: 0.001, at: 1.1 }],
  [sceneB, { opacity: 1 }, { duration: 0.001, at: 1.1 }],
  [curtain, { x: "100%" }, { duration: 0.5, at: 1.2 }],
]);
```

The wording and code here are FrameMotion's own; only Motion's public API is used.
