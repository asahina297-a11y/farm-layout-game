// 移植した描画が参考実装と同じ SVG を出すかを確かめる
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as L from '../js/render/lowpoly.js';

const root = new URL('..', import.meta.url);
const ref = (() => {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL('docs/visual/lowpoly-reference.js', root), 'utf8') + ';this.E=E;', ctx);
  return ctx.E;
})();
const crops = JSON.parse(readFileSync(new URL('data/crops.json', root), 'utf8')).crops;
const fields = JSON.parse(readFileSync(new URL('data/fields.json', root), 'utf8'));
const refKey = { carrot: 'carrot', potato: 'potato', sweet_potato: 'sweet', pumpkin: 'pumpkin' };
const norm = s => s.toLowerCase();

for (const crop of crops) {
  for (let stage = 0; stage < 6; stage++) {
    for (const wet of [false, true]) {
      test(`${crop.id} 段階${stage} ${wet ? '水やり後' : ''}は参考実装と同じ`, () => {
        const field = fields.fields[1];
        ref.setSoil({ top: field.colors.top, side: field.colors.side, mound: field.colors.mound, speck: { n: field.speckPattern.count, r: field.speckPattern.size, c: field.colors.speck } });
        const a = ref.scene(refKey[crop.id], stage, wet, 200, 200, 80);
        const b = L.scene(crop, stage, field, wet, 200, 200, 80, fields.wetDarken);
        assert.equal(norm(b), norm(a));
      });
    }
  }
}
