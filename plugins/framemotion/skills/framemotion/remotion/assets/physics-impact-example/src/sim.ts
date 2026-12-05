// Layer 1 of the physics shot: the simulation, as a pure function of the frame number.
// Rapier is deterministic for the same version, the same inputs and the same step order, so every
// frame can be baked once and then read in any order (Remotion renders frames out of order).
import RAPIER from '@dimforge/rapier3d-compat';

export type Pose = {p: [number, number, number]; q: [number, number, number, number]};
export type Baked = {fps: number; bricks: Pose[][]; ball: Pose[]};

export const COLS = 8;
export const ROWS = 6;
export const BRICK = 0.5; // edge length of one cube, metres
const SUBSTEPS = 2; // physics steps per video frame: dt = 1 / (fps * SUBSTEPS)

let baked: Baked | null = null;

const pose = (b: RAPIER.RigidBody): Pose => {
  const t = b.translation();
  const r = b.rotation();
  return {p: [t.x, t.y, t.z], q: [r.x, r.y, r.z, r.w]};
};

export const bake = async (fps: number, frames: number): Promise<Baked> => {
  if (baked && baked.fps === fps && baked.ball.length >= frames) return baked;
  await RAPIER.init();
  const world = new RAPIER.World({x: 0, y: -9.81, z: 0});
  world.timestep = 1 / (fps * SUBSTEPS);
  world.createCollider(RAPIER.ColliderDesc.cuboid(20, 0.5, 20).setTranslation(0, -0.5, 0).setFriction(0.8));

  const bricks: RAPIER.RigidBody[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
        .setTranslation((c - (COLS - 1) / 2) * BRICK, BRICK / 2 + r * BRICK, 0).setCanSleep(true));
      world.createCollider(RAPIER.ColliderDesc.cuboid(BRICK / 2 - 0.004, BRICK / 2 - 0.004, BRICK / 2 - 0.004)
        .setFriction(0.7).setRestitution(0.15).setDensity(1), body);
      bricks.push(body);
    }
  }
  const ball = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(-1.2, 1.5, 6).setLinvel(0.6, 1.2, -9).setCcdEnabled(true));
  world.createCollider(RAPIER.ColliderDesc.ball(0.45).setDensity(6).setRestitution(0.3), ball);

  const out: Baked = {fps, bricks: [], ball: []};
  for (let f = 0; f < frames; f++) {
    out.bricks.push(bricks.map(pose));
    out.ball.push(pose(ball));
    for (let s = 0; s < SUBSTEPS; s++) world.step();
  }
  world.free();
  baked = out;
  return out;
};
