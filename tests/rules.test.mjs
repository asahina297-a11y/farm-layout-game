import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../js/rules/game.js';
import { qualityChances, rollQuality } from '../js/rules/quality.js';
import { seasonOfTurn, seasonRangeLabel, dateOfTurn } from '../js/rules/season.js';

const root = new URL('..', import.meta.url);
const read = p => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const crops = read('data/crops.json'), fields = read('data/fields.json');
const data = { crops: crops.crops, fields: fields.fields, fitMultiplier: fields.fitMultiplier, wetDarken: fields.wetDarken };

test('はじめは 3,000円・春・最初から開放のフィールドに2×2', () => {
  const s = G.newGame(data);
  assert.equal(s.money, 3000);
  assert.equal(seasonOfTurn(s.turn).id, 'spring');
  assert.deepEqual(Object.keys(s.boards), ['standard', 'kanto_kuroboku']);
  assert.equal(s.boards.standard.tiles.length, 4);
});

test('季節は暦どおり（1年＝26ターン）', () => {
  assert.deepEqual(dateOfTurn(0), { month: 3, day: 1, year: 1 });
  assert.equal(seasonOfTurn(5).id, 'earlySummer');  // 5月後半
  assert.equal(seasonOfTurn(14).id, 'autumn');      // 9月
  assert.equal(seasonOfTurn(22).id, 'winter');      // 12月
  assert.equal(seasonOfTurn(26).id, 'spring');      // 2年目
  assert.equal(seasonRangeLabel(['winter', 'autumn']), '秋〜冬');
  assert.equal(seasonRangeLabel(['spring', 'earlySummer']), '春〜初夏');
});

test('品質の確率：基準は 40/30/20/10、相性でずれて合計は100', () => {
  assert.deepEqual(qualityChances('normal'), [40, 30, 20, 10]);
  for (const f of ['good', 'bad']) assert.ok(Math.abs(qualityChances(f).reduce((a, b) => a + b) - 100) < 1e-9);
  assert.ok(qualityChances('good')[3] > 10 && qualityChances('bad')[3] < 10);
  assert.equal(rollQuality('normal', () => 0), 0);
  assert.equal(rollQuality('normal', () => 0.95), 3);
});

test('成長段階：植えた直後は種まき、growTurns で収穫どき', () => {
  const carrot = G.cropById(data, 'carrot');
  const stages = [];
  for (let a = 0; a <= 9; a++) stages.push(G.stageOf(carrot, a));
  assert.deepEqual(stages, [0, 1, 1, 2, 2, 2, 3, 3, 4, 4]);
});

test('買う → 植える → ターンを進める → 収穫 → 売る が1周できる', () => {
  const s = G.newGame(data);
  assert.ok(G.buySeed(s, data, 'carrot').ok);
  assert.equal(s.money, 2600);
  assert.ok(G.plant(s, data, 'kanto_kuroboku', 0, 'carrot').ok);
  assert.equal(G.harvest(s, data, 'kanto_kuroboku', 0).ok, false);
  G.water(s, 'kanto_kuroboku');
  assert.equal(s.boards.kanto_kuroboku.tiles[0].wet, true);
  for (let i = 0; i < 8; i++) G.advanceTurn(s, data);
  assert.equal(s.boards.kanto_kuroboku.tiles[0].wet, false);
  const h = G.harvest(s, data, 'kanto_kuroboku', 0, () => 0.5); // 相性◎で 0.5 → 良
  assert.ok(h.ok);
  assert.equal(h.count, 52); // 40本 × 1.3
  assert.equal(h.quality, 1);
  assert.equal(s.records.carrot.harvested, 52);
  // ターン8は5月前半（初夏）→ にんじんは旬以外 ×1.2：80 × 1.3 × 1.2 = 124.8 → 125円
  assert.equal(G.unitSellPrice(G.cropById(data, 'carrot'), 1, s.turn), 125);
  const r = G.sell(s, data, 'carrot', 1);
  assert.equal(r.earned, 125 * 52);
  assert.equal(s.money, 2600 + 125 * 52);
  assert.deepEqual(s.produce, {});
});

test('かぼちゃは縦か横のとなりの空きマスと2つ使い、収穫で両方空く', () => {
  const s = G.newGame(data);
  G.buySeed(s, data, 'pumpkin');
  assert.equal(G.plant(s, data, 'standard', 0, 'pumpkin', 3).ok, false); // ななめは不可
  assert.ok(G.plant(s, data, 'standard', 0, 'pumpkin', 1).ok);
  assert.equal(G.ownerIndex(s.boards.standard, 1), 0);
  for (let i = 0; i < 8; i++) G.advanceTurn(s, data);
  const h = G.harvest(s, data, 'standard', 1, () => 0);
  assert.ok(h.ok);
  assert.equal(h.count, 4); // 3玉 × 1.3（標準の畑は◎）= 3.9 → 4
  assert.equal(s.boards.standard.tiles[0].plant, null);
  assert.equal(s.boards.standard.tiles[1].plant, null);
});

test('お金や種が足りないときは断る', () => {
  const s = G.newGame(data);
  s.money = 100;
  assert.equal(G.buySeed(s, data, 'carrot').ok, false);
  assert.equal(G.plant(s, data, 'standard', 0, 'carrot').ok, false);
});
