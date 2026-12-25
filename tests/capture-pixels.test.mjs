import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {AVERAGE, COMPOSE} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';

class ImageData {
  constructor(width, height) { Object.assign(this, {width, height, data: new Uint8ClampedArray(width * height * 4)}); }
}
const document = {createElement() {
  const ctx = {canvas: {getContext: () => ctx}, putImageData(d) { this.canvas.data = d.data; },
    drawImage(pic) { this.pic = pic; }, getImageData() { return this.pic; }};
  return ctx.canvas;
}};
const window = {};
vm.runInNewContext(COMPOSE + AVERAGE, {window, document, ImageData});

test('a pulse, a return, a hold and a single jump under one shutter', async () => {
  for (const [levels, target, used] of [
    [[0, 255, 255, 0], 188, 4], [[0, 255, 0, 255], 188, 4], [[0, 0, 0, 0], 0, 1],
    [[2, 2, 88, 88], 88, 1], [[0, 0, 0, 255], 0, 1], [[0, 255], 188, 2],
  ]) {
    const reads = [];
    const r = await window.__fmAverage((i) => {
      reads.push(i);
      const p = new ImageData(1, 1);
      p.data.set([levels[i], 0, 0, 255]);
      return p;
    }, levels.length);
    assert.deepEqual(reads, levels.map((_, i) => i));
    assert.equal(r.used, used);
    assert.deepEqual([...r.picture.data], [target, 0, 0, 255]);
  }
});

test('coverage and different colours of equal brightness count as detail', () => {
  const detail = (...values) => window.__fmHasDetail(Uint8ClampedArray.from(values));
  assert.ok(detail(0, 0, 0, 0, 0, 0, 0, 255));
  assert.ok(detail(255, 0, 0, 255, 0, 255, 0, 255));
  assert.ok(!detail(255, 0, 0, 255, 255, 0, 0, 255));
});
