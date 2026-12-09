// 品質の抽選。収穫の瞬間に1ブロック（2ブロック作物は1株）につき1回だけ引き、その収穫物は全部同じ品質。
import { QUALITIES, FIT_QUALITY_SHIFT } from './config.js';

/** 土地との相性をふまえた、品質ごとの確率（％、合計100） */
export function qualityChances(fit) {
  const shift = FIT_QUALITY_SHIFT[fit] || FIT_QUALITY_SHIFT.normal;
  const raw = QUALITIES.map((q, i) => Math.max(0, q.baseChance + shift[i]));
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map(x => x * 100 / sum);
}

/** 品質の番号（0=並〜3=極）を返す。random は 0以上1未満を返す関数（テストで差し替えられる） */
export function rollQuality(fit, random = Math.random) {
  const chances = qualityChances(fit);
  let r = random() * 100;
  for (let i = 0; i < chances.length; i++) { if (r < chances[i]) return i; r -= chances[i]; }
  return chances.length - 1;
}
