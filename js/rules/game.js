// ゲームの状態と操作（種を買う・植える・水やり・ターンを進める・収穫する・売る）。
// 描画には一切触れない。state はただのオブジェクトで、そのまま localStorage に保存できる。
// 各操作は state を書きかえ、{ ok: true, ... } か { ok: false, error: '理由' } を返す。
import { QUALITIES, SEASON_PRICE, START_MONEY, BOARD_SIZE } from './config.js';
import { isInSeason } from './season.js';
import { rollQuality } from './quality.js';

export const SAVE_VERSION = 1;

// ---- データの引き方 ----
export function cropById(data, id) { return data.crops.find(c => c.id === id); }
export function fieldById(data, id) { return data.fields.find(f => f.id === id); }
/** 開放されているフィールド。仮: 今は「最初から」のものだけ（開放の条件は未決） */
export function isFieldUnlocked(field) { return field.unlock === 'start'; }
export function fitOf(crop, fieldId) { return (crop.fieldFit && crop.fieldFit[fieldId]) || 'normal'; }
export function fitMultiplier(data, crop, fieldId) { return data.fitMultiplier[fitOf(crop, fieldId)]; }

// ---- 状態 ----
function emptyBoard() {
  const tiles = [];
  for (let i = 0; i < BOARD_SIZE * BOARD_SIZE; i++) tiles.push({ plant: null, wet: false });
  return { tiles };
}

export function newGame(data) {
  const boards = {};
  for (const f of data.fields) if (isFieldUnlocked(f)) boards[f.id] = emptyBoard();
  return {
    version: SAVE_VERSION,
    money: START_MONEY,
    turn: 0,
    activeField: data.fields.find(isFieldUnlocked).id,
    boards,
    seeds: {},      // cropId → 持っている種・苗（1回植える分）の数
    produce: {},    // "cropId:品質番号" → 個数
    records: {},    // cropId → { harvested: 収穫した数, best: 最高品質の番号 }
  };
}

// ---- 盤面 ----
export function boardOf(state, fieldId) { return state.boards[fieldId]; }
export function rowCol(idx) { return [Math.floor(idx / BOARD_SIZE), idx % BOARD_SIZE]; }
export function neighbors(idx) {
  const [r, c] = rowCol(idx), out = [];
  if (r > 0) out.push(idx - BOARD_SIZE);
  if (r < BOARD_SIZE - 1) out.push(idx + BOARD_SIZE);
  if (c > 0) out.push(idx - 1);
  if (c < BOARD_SIZE - 1) out.push(idx + 1);
  return out;
}
export function emptyNeighbors(board, idx) { return neighbors(idx).filter(i => !board.tiles[i].plant); }

/** そのマスの作物の本体（2ブロック作物のとなりのマスなら、株もとのマス）の番号 */
export function ownerIndex(board, idx) {
  const p = board.tiles[idx].plant;
  if (!p) return null;
  return p.anchor != null ? p.anchor : idx;
}

// ---- 成長 ----
/** 育った日数（ターン数）から 0〜4 の成長段階を出す。5（収穫）は収穫の演出のときだけ */
export function stageOf(crop, age) {
  if (age <= 0) return 0;
  if (age >= crop.growTurns) return 4;
  return 1 + Math.floor(age * 3 / crop.growTurns);
}
export function turnsLeft(crop, age) { return Math.max(0, crop.growTurns - age); }
export function isReady(crop, age) { return age >= crop.growTurns; }

// ---- 操作 ----
export function buySeed(state, data, cropId) {
  const crop = cropById(data, cropId);
  if (!crop) return { ok: false, error: 'その作物はありません' };
  if (state.money < crop.seed.price) return { ok: false, error: 'お金が足りません' };
  state.money -= crop.seed.price;
  state.seeds[cropId] = (state.seeds[cropId] || 0) + 1;
  return { ok: true };
}

/** 植える。2ブロック使う作物は partnerIdx（縦か横のとなりの空きマス）が要る */
export function plant(state, data, fieldId, idx, cropId, partnerIdx) {
  const crop = cropById(data, cropId), board = boardOf(state, fieldId);
  if (!crop || !board) return { ok: false, error: '植えられません' };
  if (!(state.seeds[cropId] > 0)) return { ok: false, error: '種・苗を持っていません' };
  if (board.tiles[idx].plant) return { ok: false, error: 'このブロックにはもう植わっています' };
  let partner = null;
  if (crop.blocks === 2) {
    if (partnerIdx == null || !emptyNeighbors(board, idx).includes(partnerIdx)) return { ok: false, error: 'となりの空きブロックを選んでください' };
    partner = partnerIdx;
  } else if (crop.blocks > 2) {
    return { ok: false, error: '3ブロック以上使う作物にはまだ対応していません' };
  }
  state.seeds[cropId] -= 1;
  board.tiles[idx].plant = { cropId, age: 0, partner };
  if (partner != null) board.tiles[partner].plant = { anchor: idx };
  return { ok: true };
}

/** 水やり（演出のみ。品質や成長には影響しない） */
export function water(state, fieldId) {
  for (const t of boardOf(state, fieldId).tiles) t.wet = true;
  return { ok: true };
}

/** ターンを進める。全フィールドの作物が1ターン育ち、土は乾く */
export function advanceTurn(state, data) {
  state.turn += 1;
  for (const board of Object.values(state.boards)) {
    for (const t of board.tiles) {
      t.wet = false;
      const p = t.plant;
      if (p && p.anchor == null) {
        const crop = cropById(data, p.cropId);
        p.age = Math.min(crop.growTurns, p.age + 1); // 収穫どきを過ぎても、そのまま待つ
      }
    }
  }
  return { ok: true };
}

/** 収穫する。この瞬間に品質を1回だけ抽選する */
export function harvest(state, data, fieldId, idx, random = Math.random) {
  const board = boardOf(state, fieldId);
  const own = ownerIndex(board, idx);
  if (own == null) return { ok: false, error: '何も植わっていません' };
  const p = board.tiles[own].plant, crop = cropById(data, p.cropId);
  if (!isReady(crop, p.age)) return { ok: false, error: 'まだ収穫できません' };
  const fit = fitOf(crop, fieldId);
  const quality = rollQuality(fit, random);
  const count = Math.round(crop.yield.count * fitMultiplier(data, crop, fieldId));
  const key = crop.id + ':' + quality;
  state.produce[key] = (state.produce[key] || 0) + count;
  const rec = state.records[crop.id] || { harvested: 0, best: -1 };
  rec.harvested += count;
  rec.best = Math.max(rec.best, quality);
  state.records[crop.id] = rec;
  board.tiles[own].plant = null;
  if (p.partner != null) board.tiles[p.partner].plant = null;
  return { ok: true, cropId: crop.id, quality, count, fit, tiles: p.partner != null ? [own, p.partner] : [own] };
}

/** 1つあたりの売値 ＝ 売値 × 品質の倍率 × 季節の倍率（円未満は四捨五入） */
export function seasonMultiplier(crop, turn) { return isInSeason(crop, turn) ? SEASON_PRICE.inSeason : SEASON_PRICE.offSeason; }
export function unitSellPrice(crop, quality, turn) {
  return Math.round(crop.unitPrice * QUALITIES[quality].priceMultiplier * seasonMultiplier(crop, turn));
}

export function sell(state, data, cropId, quality, count) {
  const key = cropId + ':' + quality, have = state.produce[key] || 0;
  if (count == null) count = have;
  if (count <= 0 || count > have) return { ok: false, error: '売る数が足りません' };
  const crop = cropById(data, cropId);
  const earned = unitSellPrice(crop, quality, state.turn) * count;
  state.produce[key] = have - count;
  if (state.produce[key] === 0) delete state.produce[key];
  state.money += earned;
  return { ok: true, earned };
}

/** 倉庫の中身を [{ cropId, quality, count }] で返す（作物の番号順・品質の高い順） */
export function produceList(state, data) {
  return Object.entries(state.produce).map(([k, count]) => {
    const [cropId, q] = k.split(':');
    return { cropId, quality: Number(q), count };
  }).filter(x => cropById(data, x.cropId))
    .sort((a, b) => cropById(data, a.cropId).no - cropById(data, b.cropId).no || b.quality - a.quality);
}

// ---- セーブ ----
/** 読み込んだセーブが今のデータと合うかを確かめ、合わなければ null */
export function restore(saved, data) {
  if (!saved || saved.version !== SAVE_VERSION) return null;
  const fresh = newGame(data);
  for (const id of Object.keys(fresh.boards)) if (!saved.boards || !saved.boards[id]) saved.boards[id] = fresh.boards[id];
  if (!fieldById(data, saved.activeField) || !saved.boards[saved.activeField]) saved.activeField = fresh.activeField;
  // データから消えた作物は盤面から取り除く
  for (const b of Object.values(saved.boards)) {
    for (const t of b.tiles) {
      if (t.plant && t.plant.anchor == null && !cropById(data, t.plant.cropId)) t.plant = null;
    }
    b.tiles.forEach(t => { if (t.plant && t.plant.anchor != null && !b.tiles[t.plant.anchor].plant) t.plant = null; });
  }
  return saved;
}
