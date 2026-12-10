// 盤面（N×N のブロック）を1枚の SVG にする。
import { soilPalette, soilTile, cropOnTile, P3, sparks } from './lowpoly.js';
import { stageOf, cropById, rowCol } from '../rules/game.js';
import { BOARD_SIZE } from '../rules/config.js';

export const S = 60;          // 1単位の大きさ（px）
const GAP = 2.1;              // ブロックの間隔（ブロックは 2×2 単位）

/** マス番号 → ワールド座標の中心 [x, z] */
export function tileWorld(idx) {
  const [r, c] = rowCol(idx), h = (BOARD_SIZE - 1) / 2;
  return [(c - h) * GAP, (r - h) * GAP];
}
export function tileCenter(idx) { const [x, z] = tileWorld(idx); return P3(x, 0, z, 0, 0, S); }
function topFace(idx) {
  const [x, z] = tileWorld(idx);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([dx, dz]) => P3(x + dx, 0, z + dz, 0, 0, S));
}
const pts = arr => arr.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');

export function viewBox() {
  const ext = (BOARD_SIZE * GAP) / 2 * Math.SQRT2 + 0.15;
  const w = ext * S, top = -(ext * 0.5 + 1.6) * S, bottom = (ext * 0.5 + 0.35) * S;
  return [-w, top, 2 * w, bottom - top];
}

/** 2ブロック作物の向き：from から to へ */
function dirBetween(from, to) { const a = tileWorld(from), b = tileWorld(to); return [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])]; }

/**
 * opts: { selected: idx|null, candidates: [idx], labels: ['A',...] }
 */
export function boardSvg(state, data, fieldId, opts = {}) {
  const field = data.fields.find(f => f.id === fieldId);
  const board = state.boards[fieldId];
  const soil = soilPalette(field, data.wetDarken);
  const n = board.tiles.length;
  // 奥から手前へ（画面の上から下へ）
  const order = [...Array(n).keys()].sort((a, b) => tileCenter(a)[1] - tileCenter(b)[1]);
  let body = '';
  for (const idx of order) {
    const t = board.tiles[idx], [cx, cy] = tileCenter(idx);
    body += soilTile(soil, t.wet, cx, cy, S);
    const p = t.plant;
    if (!p) continue;
    if (p.anchor != null) {
      const a = board.tiles[p.anchor].plant, crop = cropById(data, a.cropId);
      body += cropOnTile({ crop, stage: stageOf(crop, a.age), role: 'partner', dir: dirBetween(idx, p.anchor) }, soil, t.wet, cx, cy, S);
    } else {
      const crop = cropById(data, p.cropId);
      const plant = p.partner != null
        ? { crop, stage: stageOf(crop, p.age), role: 'anchor', dir: dirBetween(idx, p.partner) }
        : { crop, stage: stageOf(crop, p.age), role: 'single' };
      body += cropOnTile(plant, soil, t.wet, cx, cy, S);
    }
  }
  // 選択中・候補のふち
  let marks = '';
  for (const idx of opts.candidates || []) marks += '<polygon class="cand" points="' + pts(topFace(idx)) + '"/>';
  if (opts.selected != null) for (const idx of [].concat(opts.selected)) marks += '<polygon class="sel" points="' + pts(topFace(idx)) + '"/>';
  // タップ用の透明な面（ブロックの上面）
  let hits = '';
  for (let idx = 0; idx < n; idx++) {
    const label = (opts.labels || [])[idx] || '';
    hits += '<polygon class="hit" data-idx="' + idx + '" points="' + pts(topFace(idx)) + '" role="button" tabindex="0" aria-label="ブロック' + label + '"/>';
  }
  const vb = viewBox();
  return '<svg class="board-svg" viewBox="' + vb.map(v => v.toFixed(1)).join(' ') + '" xmlns="http://www.w3.org/2000/svg">' +
    '<g class="tiles">' + body + '</g><g class="marks">' + marks + '</g><g class="fx"></g><g class="hits">' + hits + '</g></svg>';
}

/** 収穫の演出：作物がポンと飛び出し、そのあと光の粒が1つずつ現れる */
export function harvestFx(crop, idx, qualitySparks, soilField, data) {
  const [cx, cy] = tileCenter(idx);
  const soil = soilPalette(soilField, data.wetDarken);
  return '<g class="pop">' + cropOnTile({ crop, stage: 5, role: 'single' }, soil, false, cx, cy, S) + '</g>' +
    '<g class="pop-sparks">' + sparks(cx, cy - 0.2 * S, S * 0.9, qualitySparks, true) + '</g>';
}
