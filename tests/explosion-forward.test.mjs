import test from 'node:test';
import assert from 'node:assert/strict';

test('the explosion matches a fresh simulation after a hold, forward jump and rewind', async (t) => {
  let pixels, testIndex = 0;
  const ctx = {putImageData(image) { pixels = image.data.slice(); }, clearRect() {}, drawImage() {}};
  const spec = {fx: 'explosions/big-explosion', seed: 99, width: 640, height: 360, scale: 2, fps: 30};
  const globals = {
    window: {PIXEL_SPEC: spec},
    document: {getElementById: () => ({getContext: () => ctx})},
    ImageData: class { constructor(data) { this.data = data; } },
    OffscreenCanvas: class { getContext() { return ctx; } },
  };
  for (const [key, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
    Object.defineProperty(globalThis, key, {value, configurable: true});
  }
  const player = '../plugins/framemotion/skills/framemotion/assets/pixel-engine/framemotion/player.js';
  await import(player);
  const draw = window.renderFrameAt;
  for (const f of [7, 23, 23, 87, 9, 24]) {
    await draw(f / 30);
    const actual = pixels;
    await import(player + '?cold=' + f + '-' + testIndex++);
    await window.renderFrameAt(f / 30);
    assert.ok(Buffer.from(actual).equals(Buffer.from(pixels)), 'frame ' + f);
  }
});
