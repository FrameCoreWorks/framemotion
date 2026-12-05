# Physics impact example (Rapier, baked per frame)

A cube wall and a heavy ball, simulated with Rapier and rendered through `@remotion/three`. Original synthetic geometry: no product, model, texture, font or audio. It is a teaching fixture and a starter for impact and product-drop shots, not a client concept.

## Why not `@react-three/rapier` directly

[`pmndrs/react-three-rapier`](https://github.com/pmndrs/react-three-rapier) (MIT, 2.2.0) is the React wrapper of Rapier and the right tool for a physics scene that runs live in a browser page. Remotion renders frames out of order and in several tabs, and a live `<Physics>` loop advances with wall-clock time, so a film built on it changes between renders. This starter uses the same engine at the same version (`@dimforge/rapier3d-compat` 0.19.2, Apache-2.0, the version react-three-rapier 2.2.0 pins) and bakes the simulation once into a table of poses. Every frame is then a lookup, so any frame can be rendered alone and the film is repeatable.

## Contract

- `FrameCorePhysics`: 640 × 360, 30 FPS, 150 frames (5 s); final valid frame 149.
- `src/sim.ts` (layer: simulation): fixed time step `1 / (fps × 2)`, two steps per frame, bodies created in a fixed order, CCD on the ball. Same version and inputs give the same poses.
- `src/index.tsx` (layers: scene, camera push-in): reads the baked poses by frame; `delayRender` waits for the physics engine to start.
- To change the shot, edit the constants and bodies in `sim.ts` (wall size, ball mass `setDensity`, ball velocity `setLinvel`, restitution, friction) and check control frames before a full render.

## Authorized local use

Copy this folder to a new authorized project outside the installed plugin before installing or writing outputs.

```sh
npm ci
npm run typecheck
npm run studio
npm run still
npm run render
```

Pass `--browser-executable` to use an installed Chromium instead of a download. Rendering is the same Remotion path as the [three motion example](../three-motion-example/README.md); confirm GPU or browser support before a long render.

## Evidence

Type check and six control frames (0, 30, 45, 60, 90, 149) rendered and looked at in the Claude cloud sandbox with software rendering: the wall stands, the ball breaks through at about frame 30, cubes scatter and settle. A full encoded film and a render on the user's Mac: `NOT_RUN`.
