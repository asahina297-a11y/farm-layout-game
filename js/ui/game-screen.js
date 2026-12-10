// ゲーム画面：盤面・ショップ・倉庫・作物タップのシート
import * as G from '../rules/game.js';
import { QUALITIES } from '../rules/config.js';
import { seasonOfTurn, seasonRangeLabel, turnDateLabel, isInSeason } from '../rules/season.js';
import { boardSvg, harvestFx } from '../render/board.js';
import { STAGE_LABELS } from '../render/lowpoly.js';
import { esc, yen, num, ICON, stars, qualityName, cropIcon, cropPicture, openSheet, closeSheet, toast, seedKind } from './common.js';

const LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P'];
const FIT_TEXT = { good: '得意', normal: 'ふつう', bad: '苦手' };
const FIT_MARK = { good: '◎', normal: '○', bad: '✕' };
const UNLOCK_TEXT = { mid: '中盤で開放', late: '後半で開放' };

let ui = { selected: null, partner: null }; // partner = { anchor, cropId, candidates }

export function renderGame(ctx) {
  const { data, state } = ctx;
  const field = G.fieldById(data, state.activeField);
  const season = seasonOfTurn(state.turn);
  const seedTotal = Object.values(state.seeds).reduce((a, b) => a + b, 0);
  const produceTotal = Object.values(state.produce).reduce((a, b) => a + b, 0);
  const app = document.getElementById('app');
  app.innerHTML = `
  <main class="screen game">
    <header class="topbar">
      <div class="when">
        <small>${esc(field.name)} · ${turnDateLabel(state.turn)}</small>
        <strong>${season.name} · ${state.turn + 1}ターン目</strong>
      </div>
      <div class="money" aria-label="所持金">${ICON.coin()}${yen(state.money)}</div>
      <a class="icon-btn" href="#/zukan" aria-label="作物図鑑をひらく">${ICON.book()}</a>
    </header>
    <nav class="fields" aria-label="フィールド">
      ${data.fields.map(f => {
        const open = G.isFieldUnlocked(f);
        return `<button class="chip" data-field="${esc(f.id)}" aria-pressed="${f.id === state.activeField}" ${open ? '' : 'disabled'}>
          <span class="swatch" style="background:${esc(f.colors.top)}"></span>${esc(f.name)}${open ? '' : ICON.lock() + `<span class="muted" style="font-size:11px">${UNLOCK_TEXT[f.unlock] || ''}</span>`}
        </button>`;
      }).join('')}
    </nav>
    ${ui.partner ? `<div class="hint"><span>かぼちゃのつるが広がる、となりのブロックをタップしてください</span><button class="btn small sub" data-cancel-partner>やめる</button></div>` : ''}
    <div class="board-wrap" id="board"></div>
    <div class="actions">
      <button class="act" data-act="shop">${ICON.shop()}ショップ${seedTotal ? `<span class="badge">種・苗 ${seedTotal}</span>` : ''}</button>
      <button class="act" data-act="water">${ICON.water()}水やり</button>
      <button class="act" data-act="store">${ICON.box()}倉庫${produceTotal ? `<span class="badge">${produceTotal}個</span>` : ''}</button>
      <button class="act next" data-act="next">ターンを進める${ICON.next()}</button>
    </div>
    <button class="restart" data-act="restart">はじめからやり直す</button>
  </main>`;
  drawBoard(ctx);

  app.querySelectorAll('[data-field]').forEach(b => b.addEventListener('click', () => {
    state.activeField = b.dataset.field; ui = { selected: null, partner: null }; ctx.save(); renderGame(ctx);
  }));
  const cancel = app.querySelector('[data-cancel-partner]');
  if (cancel) cancel.addEventListener('click', () => { ui.partner = null; ui.selected = null; renderGame(ctx); });
  app.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => onAction(ctx, b.dataset.act)));
}

function drawBoard(ctx) {
  const { data, state } = ctx;
  const el = document.getElementById('board');
  el.innerHTML = boardSvg(state, data, state.activeField, {
    selected: ui.selected, candidates: ui.partner ? ui.partner.candidates : [], labels: LABELS,
  });
  el.querySelectorAll('.hit').forEach(h => {
    const go = () => onTile(ctx, Number(h.dataset.idx));
    h.addEventListener('click', go);
    h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
}

function onTile(ctx, idx) {
  const { data, state } = ctx;
  const board = G.boardOf(state, state.activeField);
  if (ui.partner) {
    const p = ui.partner;
    if (p.candidates.includes(idx)) {
      const r = G.plant(state, data, state.activeField, p.anchor, p.cropId, idx);
      ui = { selected: null, partner: null };
      if (!r.ok) toast(esc(r.error));
      else { ctx.save(); toast(`${esc(G.cropById(data, p.cropId).name)}を植えました`); }
      renderGame(ctx);
    } else if (idx === p.anchor) {
      ui = { selected: null, partner: null }; renderGame(ctx);
    } else toast('となりの空いているブロックを選んでください');
    return;
  }
  const own = G.ownerIndex(board, idx);
  if (own == null) plantSheet(ctx, idx);
  else cropSheet(ctx, own);
}

// ---- 植えるシート ----
function plantSheet(ctx, idx) {
  const { data, state } = ctx;
  const fieldId = state.activeField, board = G.boardOf(state, fieldId);
  ui.selected = idx; drawBoard(ctx);
  const rows = data.crops.map(crop => {
    const have = state.seeds[crop.id] || 0, fit = G.fitOf(crop, fieldId);
    const needPartner = crop.blocks === 2, noRoom = needPartner && G.emptyNeighbors(board, idx).length === 0;
    let btn;
    if (noRoom) btn = `<button class="btn small" disabled>となりに空きがない</button>`;
    else if (have > 0) btn = `<button class="btn small" data-plant="${esc(crop.id)}">植える</button>`;
    else btn = `<button class="btn small sub" data-buyplant="${esc(crop.id)}" ${state.money < crop.seed.price ? 'disabled' : ''}>買って植える<br><span class="price" style="font-size:12px">${yen(crop.seed.price)}</span></button>`;
    return `<div class="row">
      <div class="thumb">${cropIcon(crop, 5)}</div>
      <div class="main"><b>${esc(crop.name)}</b>
        <div class="tags"><span class="tag season">旬 ${seasonRangeLabel(crop.season)}</span><span class="tag">この土地 ${FIT_MARK[fit]}${FIT_TEXT[fit]}</span>${crop.blocks > 1 ? `<span class="tag">${crop.blocks}ブロック</span>` : ''}</div>
        <small>持っている${esc(seedKind(crop))}：${have}　育つまで ${crop.growTurns}ターン</small>
      </div>${btn}</div>`;
  }).join('');
  const sheet = openSheet(`
    <div class="sheet-head"><div class="title"><small>${esc(G.fieldById(data, fieldId).name)}</small><h1>ブロック${LABELS[idx]}に植える</h1></div>
    <button class="close" data-close aria-label="閉じる">${ICON.close()}</button></div>
    <div class="list">${rows}</div>`, { label: '植える作物を選ぶ', onClose: () => { if (!ui.partner) { ui.selected = null; drawBoard(ctx); } } });
  sheet.querySelector('[data-close]').addEventListener('click', closeSheet);
  const doPlant = cropId => {
    const crop = G.cropById(data, cropId);
    if (crop.blocks === 2) {
      ui.partner = { anchor: idx, cropId, candidates: G.emptyNeighbors(board, idx) };
      ui.selected = idx;
      closeSheet(); renderGame(ctx);
      return;
    }
    const r = G.plant(state, data, fieldId, idx, cropId);
    closeSheet();
    if (!r.ok) { toast(esc(r.error)); return; }
    ctx.save(); toast(`${esc(crop.name)}を植えました`); renderGame(ctx);
  };
  sheet.querySelectorAll('[data-plant]').forEach(b => b.addEventListener('click', () => doPlant(b.dataset.plant)));
  sheet.querySelectorAll('[data-buyplant]').forEach(b => b.addEventListener('click', () => {
    const r = G.buySeed(state, data, b.dataset.buyplant);
    if (!r.ok) { toast(esc(r.error)); return; }
    ctx.save(); doPlant(b.dataset.buyplant);
  }));
}

// ---- 育て途中の作物をタップしたときのシート ----
function cropSheet(ctx, own) {
  const { data, state } = ctx;
  const fieldId = state.activeField, board = G.boardOf(state, fieldId);
  const p = board.tiles[own].plant, crop = G.cropById(data, p.cropId);
  const stage = G.stageOf(crop, p.age), left = G.turnsLeft(crop, p.age), ready = G.isReady(crop, p.age);
  const fit = G.fitOf(crop, fieldId), season = seasonOfTurn(state.turn), inSeason = isInSeason(crop, state.turn);
  ui.selected = p.partner != null ? [own, p.partner] : own; drawBoard(ctx);
  const blockName = 'ブロック' + LABELS[own] + (p.partner != null ? '・' + LABELS[p.partner] : '');
  const sheet = openSheet(`
    <div class="sheet-head">
      <div class="thumb">${cropIcon(crop, stage)}</div>
      <div class="title"><small>${blockName}</small><h1>${esc(crop.name)}</h1></div>
      <button class="close" data-close aria-label="閉じる">${ICON.close()}</button>
    </div>
    <div>
      <div class="progress-top"><span style="font-weight:700">${STAGE_LABELS[stage]}（${stage + 1} / 6）</span>
      <span class="muted">${ready ? '収穫できます' : `収穫まであと ${left}ターン`}</span></div>
      <div class="bars" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map(i => `<div class="${i <= stage ? 'on' : ''}"></div>`).join('')}</div>
    </div>
    <div class="facts">
      <div><small>旬</small><b style="color:#2A6634">${seasonRangeLabel(crop.season)}</b></div>
      <div><small>この土地と</small><b>${FIT_TEXT[fit]}</b></div>
      <div><small>基本の売値</small><b class="price">${num(crop.unitPrice)}円/${esc(crop.yield.unit)}</b></div>
    </div>
    <div class="notice">${ICON.warn()}<span>${inSeason
      ? `今は${season.name}。旬なので出回る量が多く、安く売れる（×0.8）。`
      : `今は${season.name}。旬ではないので、高く売れる（×1.2）。`}${ready ? '<br>収穫どきのサイン：' + esc(crop.readySign) : ''}</span></div>
    ${ready ? `<button class="btn" data-harvest>収穫する</button>` : ''}
    <a class="btn ${ready ? 'sub' : ''}" href="#/zukan/${encodeURIComponent(crop.id)}">${ICON.book(ready ? '#2E7D3E' : '#FFFFFF', 20)}図鑑で詳しく見る</a>
  `, { label: crop.name + 'のようす', onClose: () => { ui.selected = null; drawBoard(ctx); } });
  sheet.querySelector('[data-close]').addEventListener('click', closeSheet);
  sheet.querySelector('a.btn').addEventListener('click', () => closeSheet());
  const hb = sheet.querySelector('[data-harvest]');
  if (hb) hb.addEventListener('click', () => doHarvest(ctx, own));
}

function doHarvest(ctx, own) {
  const { data, state } = ctx;
  const fieldId = state.activeField;
  const r = G.harvest(state, data, fieldId, own);
  closeSheet();
  if (!r.ok) { toast(esc(r.error)); return; }
  ctx.save();
  renderGame(ctx);
  const crop = G.cropById(data, r.cropId), q = QUALITIES[r.quality];
  const fx = document.querySelector('#board .fx');
  if (fx) {
    fx.innerHTML = harvestFx(crop, r.tiles[r.tiles.length - 1], q.sparks, G.fieldById(data, fieldId), data);
    setTimeout(() => { fx.classList.add('fx-out'); }, 2300);
    setTimeout(() => { if (fx.isConnected) { fx.innerHTML = ''; fx.classList.remove('fx-out'); } }, 2800);
  }
  toast(`${esc(crop.name)}（${q.name}）${q.sparks ? stars(q.sparks, 14) : ''} × ${r.count}${esc(crop.yield.unit)} を収穫しました`, 3200);
}

function onAction(ctx, act) {
  const { data, state } = ctx;
  if (act === 'shop') return shopSheet(ctx);
  if (act === 'store') return storeSheet(ctx);
  if (act === 'water') {
    G.water(state, state.activeField); ctx.save(); renderGame(ctx);
    return toast('水をまきました。ターンが進むと乾きます');
  }
  if (act === 'next') {
    ui = { selected: null, partner: null };
    G.advanceTurn(state, data); ctx.save(); renderGame(ctx);
    const readyCount = Object.values(state.boards).flatMap(b => b.tiles)
      .filter(t => t.plant && t.plant.anchor == null && G.isReady(G.cropById(data, t.plant.cropId), t.plant.age)).length;
    return toast(`${turnDateLabel(state.turn)}（${seasonOfTurn(state.turn).name}）になりました${readyCount ? `<br>収穫どきの作物が ${readyCount}つあります` : ''}`);
  }
  if (act === 'restart') {
    if (confirm('はじめからやり直しますか？ 今のセーブデータは消えます。')) { ui = { selected: null, partner: null }; ctx.reset(); }
  }
}

// ---- ショップ ----
function shopSheet(ctx) {
  const { data, state } = ctx;
  const draw = () => {
    const rows = data.crops.map(crop => `<div class="row">
      <div class="thumb">${cropIcon(crop, 5)}</div>
      <div class="main"><b>${esc(crop.name)}</b>
        <div class="tags"><span class="tag season">旬 ${seasonRangeLabel(crop.season)}</span>${crop.blocks > 1 ? `<span class="tag">${crop.blocks}ブロック</span>` : ''}</div>
        <small>${esc(crop.seed.label)}（1回植える分）・持っている数 ${state.seeds[crop.id] || 0}</small>
      </div>
      <button class="btn small" data-buy="${esc(crop.id)}" ${state.money < crop.seed.price ? 'disabled' : ''}>${yen(crop.seed.price)}</button></div>`).join('');
    return `<div class="sheet-head"><div class="title"><small>所持金 <span class="price">${yen(state.money)}</span></small><h1>種・苗を買う</h1></div>
      <button class="close" data-close aria-label="閉じる">${ICON.close()}</button></div><div class="list">${rows}</div>`;
  };
  const open = () => {
    const sheet = openSheet(draw(), { label: 'ショップ', onClose: () => renderGame(ctx) });
    sheet.querySelector('[data-close]').addEventListener('click', closeSheet);
    sheet.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
      const r = G.buySeed(state, data, b.dataset.buy);
      if (!r.ok) return toast(esc(r.error));
      ctx.save(); toast(`${esc(G.cropById(data, b.dataset.buy).seed.label)}を買いました`);
      const y = sheet.scrollTop; const s2 = open(); s2.scrollTop = y; s2.style.animation = 'none';
    }));
    return sheet;
  };
  open();
}

// ---- 倉庫（売る） ----
function storeSheet(ctx) {
  const { data, state } = ctx;
  const open = () => {
    const list = G.produceList(state, data);
    const season = seasonOfTurn(state.turn);
    let total = 0;
    const rows = list.map(it => {
      const crop = G.cropById(data, it.cropId), unit = G.unitSellPrice(crop, it.quality, state.turn);
      total += unit * it.count;
      const sm = isInSeason(crop, state.turn) ? '旬 ×0.8' : '旬以外 ×1.2';
      return `<div class="row">
        <div class="thumb">${cropIcon(crop, 5)}</div>
        <div class="main"><b>${esc(crop.name)}　${qualityName(it.quality)} ${stars(QUALITIES[it.quality].sparks, 14)}</b>
          <small>${it.count}${esc(crop.yield.unit)} · 1${esc(crop.yield.unit)} <span class="price">${num(unit)}円</span>（${sm}）</small>
        </div>
        <button class="btn small" data-sell="${esc(it.cropId)}:${it.quality}">売る<br><span style="font-size:12px">${yen(unit * it.count)}</span></button></div>`;
    }).join('');
    const sheet = openSheet(`
      <div class="sheet-head"><div class="title"><small>今は${season.name} · 所持金 <span class="price">${yen(state.money)}</span></small><h1>倉庫</h1></div>
      <button class="close" data-close aria-label="閉じる">${ICON.close()}</button></div>
      ${list.length ? `<div class="list">${rows}</div>
        <div class="sum"><span>ぜんぶ売ると</span><b class="price">${yen(total)}</b></div>
        <button class="btn" data-sellall>ぜんぶ売る</button>`
        : `<p class="empty">まだ何もありません。収穫した作物がここに入ります。</p>`}
      <p class="muted" style="font-size:12px;line-height:1.6">売値 ＝ 1つあたりの売値 × 品質の倍率 × 季節の倍率。料理はまだ作れません（準備中）。</p>
    `, { label: '倉庫', onClose: () => renderGame(ctx) });
    sheet.querySelector('[data-close]').addEventListener('click', closeSheet);
    sheet.querySelectorAll('[data-sell]').forEach(b => b.addEventListener('click', () => {
      const [cropId, q] = b.dataset.sell.split(':');
      const r = G.sell(state, data, cropId, Number(q));
      if (!r.ok) return toast(esc(r.error));
      ctx.save(); toast(`${yen(r.earned)}で売れました`);
      open().style.animation = 'none';
    }));
    const all = sheet.querySelector('[data-sellall]');
    if (all) all.addEventListener('click', () => {
      let sum = 0;
      for (const it of G.produceList(state, data)) { const r = G.sell(state, data, it.cropId, it.quality); if (r.ok) sum += r.earned; }
      ctx.save(); toast(`${yen(sum)}で売れました`);
      open().style.animation = 'none';
    });
    return sheet;
  };
  open();
}

export function resetGameUi() { ui = { selected: null, partner: null }; }
export { cropPicture };
