// 画面づくりの共通部品（アイコン・シート・トースト・文字の整形）
import { QUALITIES } from '../rules/config.js';
import { scene, cropOnly } from '../render/lowpoly.js';

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const num = n => n.toLocaleString('ja-JP');
export const yen = n => num(n) + '円';

const svg = (d, color = 'currentColor', size = 20, extra = '') =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${d}</svg>`;
export const ICON = {
  back: (c = '#22301E') => svg('<path d="M15 6l-6 6 6 6"/>', c),
  book: (c = '#2E7D3E', s = 22) => svg('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M9 7h6"/>', c, s),
  coin: (c = '#8F3F0B') => svg('<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10.5h5"/>', c, 18),
  close: (c = '#22301E') => svg('<path d="M6 6l12 12M18 6L6 18"/>', c, 18),
  warn: (c = '#8F3F0B') => svg('<path d="M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>', c, 18),
  bulb: (c = '#8F3F0B') => svg('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>', c, 22),
  rotate: (c = '#2A6634') => svg('<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4"/>', c, 14),
  plus: (c = '#5E6656') => svg('<path d="M12 5v14M5 12h14"/>', c, 18),
  lock: (c = '#5E6656') => svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', c, 14),
  water: (c = '#2E7D3E') => svg('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>', c, 24),
  shop: (c = '#2E7D3E') => svg('<path d="M4 9h16l-1.5 11h-13z"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/>', c, 24),
  box: (c = '#2E7D3E') => svg('<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>', c, 24),
  home: (c = '#2E7D3E') => svg('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>', c, 20),
  next: (c = '#FFFFFF') => svg('<path d="M5 12h14M13 6l6 6-6 6"/>', c, 20),
  neighbors: (c = '#2A6634') => svg('<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/><path d="M11 7h4a2 2 0 0 1 2 2v4"/>', c, 20),
  sign: (c = '#2A6634') => svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>', c, 20),
};

/** 光の粒（星）を n 個 */
export function stars(n, size = 16) {
  let o = '';
  for (let i = 0; i < n; i++) o += `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#E8A915"/></svg>`;
  return `<span class="stars" role="img" aria-label="光の粒${n}つ">${o}</span>`;
}
export const qualityName = q => QUALITIES[q].name;

/** SVG の中身から、ちょうど収まる viewBox を作る */
function fit(inner, pad = 4) {
  const nums = [...inner.matchAll(/points="([^"]+)"/g)].flatMap(m => m[1].trim().split(/\s+/).map(p => p.split(',').map(Number)));
  if (!nums.length) return `<svg viewBox="0 0 10 10"></svg>`;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of nums) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return `<svg viewBox="${(x0 - pad).toFixed(1)} ${(y0 - pad).toFixed(1)} ${(x1 - x0 + 2 * pad).toFixed(1)} ${(y1 - y0 + 2 * pad).toFixed(1)}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
}
/** 作物の小さな絵（土のブロックつき）。field を渡すとその土で描く */
export function cropPicture(crop, stage = 5, field = null, wetDarken) { return fit(scene(crop, stage, field, false, 0, 0, 40, wetDarken)); }
/** 作物だけの小さな絵 */
export function cropIcon(crop, stage = 5) { return fit(cropOnly(crop, stage, 0, 0, 40)); }

// ---- 下から出るシート ----
let onCloseCb = null;
export function openSheet(html, { label = '', onClose } = {}) {
  const root = document.getElementById('sheet-root');
  root.innerHTML = `<div class="scrim" data-close></div><section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="grip"></div>${html}</section>`;
  onCloseCb = onClose || null;
  root.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', closeSheet));
  const first = root.querySelector('.sheet button, .sheet a');
  if (first) first.focus({ preventScroll: true });
  return root.querySelector('.sheet');
}
export function closeSheet() {
  const root = document.getElementById('sheet-root');
  if (!root.innerHTML) return;
  root.innerHTML = '';
  const cb = onCloseCb; onCloseCb = null;
  if (cb) cb();
}
export const sheetOpen = () => !!document.getElementById('sheet-root').innerHTML;
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

// ---- トースト ----
let toastTimer = null;
export function hideToast() { clearTimeout(toastTimer); document.getElementById('toast').classList.remove('show'); }
export function toast(html, ms = 2600) {
  const el = document.getElementById('toast');
  el.innerHTML = html;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

/** 種・苗のラベルから単位の前の部分だけを取り出す（「種芋7個」→「種芋」） */
export const seedKind = crop => crop.seed.label.replace(/[0-9０-９].*$/, '') || '種';
