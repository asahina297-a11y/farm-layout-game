// 季節とカレンダー。
// 仮: 設計書では「1ターンの中で季節をどう進めるか」は未決。
//     ここでは春（3月1日）から始めて、1ターン＝2週間ずつ暦どおりに進める（1年＝26ターン）。
//     植える時期の制限はかけない。
import { DAYS_PER_TURN } from './config.js';

/** 季節の id は crops.json の season と同じ。月は 1〜12 */
export const SEASONS = [
  { id: 'spring', name: '春', months: [3, 4] },
  { id: 'earlySummer', name: '初夏', months: [5, 6] },
  { id: 'summer', name: '夏', months: [7, 8] },
  { id: 'autumn', name: '秋', months: [9, 10, 11] },
  { id: 'winter', name: '冬', months: [12, 1, 2] },
];

export const TURNS_PER_YEAR = 26;
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const START_MONTH = 3; // 仮: 春（3月1日）から始める

/** ターン（0から数える）の最初の日の月と日 */
export function dateOfTurn(turn) {
  let day = (turn % TURNS_PER_YEAR) * DAYS_PER_TURN;
  let m = START_MONTH;
  while (day >= MONTH_DAYS[m - 1]) { day -= MONTH_DAYS[m - 1]; m = m === 12 ? 1 : m + 1; }
  return { month: m, day: day + 1, year: Math.floor(turn / TURNS_PER_YEAR) + 1 };
}

export function seasonOfTurn(turn) {
  const { month } = dateOfTurn(turn);
  return SEASONS.find(s => s.months.includes(month));
}

export function seasonName(id) { const s = SEASONS.find(x => x.id === id); return s ? s.name : id; }

/** 作物の旬を「秋〜冬」のような文字にする */
export function seasonRangeLabel(ids) {
  if (!ids || ids.length === 0) return 'なし';
  const order = SEASONS.map(s => s.id);
  const sorted = [...ids].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return sorted.length === 1 ? seasonName(sorted[0]) : seasonName(sorted[0]) + '〜' + seasonName(sorted[sorted.length - 1]);
}

export function isInSeason(crop, turn) { return crop.season.includes(seasonOfTurn(turn).id); }

/** 「3月前半」のような表示 */
export function turnDateLabel(turn) {
  const { month, day } = dateOfTurn(turn);
  return month + '月' + (day <= 15 ? '前半' : '後半');
}
