// ゲームのルールの数値（作物・フィールドの数値は data/*.json にある）。
// 描画から分けてあり、Swift版にそのまま書き写せるようにしている。

/** 品質。光の粒の数・売値の倍率・出る確率（基準）は設計書どおり */
export const QUALITIES = [
  { id: 'nami', name: '並', sparks: 0, priceMultiplier: 1.0, baseChance: 40 },
  { id: 'ryo', name: '良', sparks: 1, priceMultiplier: 1.3, baseChance: 30 },
  { id: 'yu', name: '優', sparks: 2, priceMultiplier: 1.8, baseChance: 20 },
  { id: 'kiwami', name: '極', sparks: 3, priceMultiplier: 3.0, baseChance: 10 },
];

// 仮: 土地との相性で品質の出る確率をずらす量（％ポイント、並・良・優・極の順）。
// 設計書は「相性は品質の出やすさにも効く」とだけあり、数値は未決。
export const FIT_QUALITY_SHIFT = {
  good: [-10, 2, 5, 3],
  normal: [0, 0, 0, 0],
  bad: [15, -5, -6, -4],
};

/** 季節の倍率（設計書）：旬は安く、旬以外は高い */
export const SEASON_PRICE = { inSeason: 0.8, offSeason: 1.2 };

// 仮: 初期資金。設計書では未決。
export const START_MONEY = 3000;

/** 盤面の大きさ（最初は2×2。レベルアップで広がるのは未決） */
export const BOARD_SIZE = 2;

/** 1ターン＝2週間 */
export const DAYS_PER_TURN = 14;
