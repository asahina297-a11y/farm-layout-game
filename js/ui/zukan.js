// 作物図鑑：一覧と詳細。作物データから自動で並ぶ。
import * as G from '../rules/game.js';
import { QUALITIES, SEASON_PRICE } from '../rules/config.js';
import { SEASONS, seasonRangeLabel } from '../rules/season.js';
import { cropOnly, setYaw, resetYaw, DEFAULT_YAW } from '../render/lowpoly.js';
import { esc, num, ICON, stars, cropPicture, seedKind } from './common.js';

let filter = 'all';
const TYPE_TEXT = { root: '根菜（土の中で育つ）', fruit: '果菜（地上で実が育つ）' };

const harvested = (state, id) => !!(state.records[id] && state.records[id].harvested > 0);

export function renderZukanList(ctx) {
  const { data, state } = ctx;
  const done = data.crops.filter(c => harvested(state, c.id)).length;
  const crops = [...data.crops].sort((a, b) => a.no - b.no).filter(c =>
    filter === 'all' || (filter === 'done' ? harvested(state, c.id) : !harvested(state, c.id)));
  const app = document.getElementById('app');
  app.innerHTML = `
  <main class="screen">
    <header class="zk-head">
      <a class="icon-btn" href="#/" aria-label="ゲームにもどる">${ICON.back()}</a>
      <div style="flex-grow:1"><h1>作物図鑑</h1><p>収穫済み ${done} / ${data.crops.length}種類</p></div>
    </header>
    <div class="zk-filter" role="group" aria-label="絞り込み">
      ${[['all', 'すべて'], ['done', '収穫済み'], ['todo', '未収穫']].map(([k, t]) => `<button class="chip" data-filter="${k}" aria-pressed="${filter === k}">${t}</button>`).join('')}
    </div>
    <div class="zk-grid">
      ${crops.map(c => {
        const ok = harvested(state, c.id);
        return `<a class="card ${ok ? '' : 'locked'}" href="#/zukan/${encodeURIComponent(c.id)}">
          <div class="pic">${cropPicture(c, 5)}${ok ? '' : '<span class="lock">未収穫</span>'}</div>
          <div class="info">
            <div class="name"><b>${esc(c.name)}</b><small>No.${String(c.no).padStart(2, '0')}</small></div>
            <div class="tags"><span class="tag season">${seasonRangeLabel(c.season)}</span><span class="tag price">${esc(seedKind(c))} ${num(c.seed.price)}円</span>${c.blocks > 1 ? `<span class="tag">${c.blocks}ブロック</span>` : ''}</div>
          </div></a>`;
      }).join('')}
      ${crops.length ? '' : '<p class="empty" style="grid-column:1/-1">この条件の作物はありません</p>'}
      <div class="zk-more">${ICON.plus()}新しい作物は、アップデートで追加されます</div>
    </div>
  </main>`;
  app.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => { filter = b.dataset.filter; renderZukanList(ctx); }));
}

export function renderZukanDetail(ctx, cropId) {
  const { data, state } = ctx;
  const c = G.cropById(data, cropId);
  if (!c) { location.hash = '#/zukan'; return; }
  const rec = state.records[c.id], ok = harvested(state, c.id);
  const unit = esc(c.yield.unit);
  const goodFields = data.fields.filter(f => G.fitOf(c, f.id) === 'good');
  const badFields = data.fields.filter(f => G.fitOf(c, f.id) === 'bad');
  const nameOf = id => { const x = G.cropById(data, id); return x ? x.name : id; };
  const app = document.getElementById('app');
  app.innerHTML = `
  <main class="screen dt">
    <header class="zk-head">
      <a class="icon-btn" href="#/zukan" aria-label="図鑑の一覧にもどる">${ICON.back()}</a>
      <span class="dt-crumb">作物図鑑 / No.${String(c.no).padStart(2, '0')}</span>
      <a class="icon-btn" href="#/" aria-label="畑にもどる">${ICON.home()}</a>
    </header>
    <div class="dt-model" id="model" role="img" aria-label="${esc(c.name)}の低ポリモデル。左右にスワイプで回転">
      <svg class="model" viewBox="-130 -128 260 196" xmlns="http://www.w3.org/2000/svg"></svg>
      <span class="rot">${ICON.rotate()}スワイプで回転</span>
    </div>
    <div class="dt-title">
      <div class="t"><h1>${esc(c.name)}</h1>${ok ? '<span class="badge-ok">収穫済み</span>' : '<span class="badge-no">未収穫</span>'}</div>
      <p>${esc(c.family)} · ${TYPE_TEXT[c.type] || ''}</p>
    </div>
    <div class="tiles2" style="margin-top:14px">
      <div><small>収穫した数</small><div class="v big">${num(rec ? rec.harvested : 0)}<span class="u">${unit}</span></div></div>
      <div><small>これまでの最高品質</small>${rec && rec.best >= 0
        ? `<div class="v big" style="display:flex;align-items:center;gap:4px">${QUALITIES[rec.best].name} ${stars(QUALITIES[rec.best].sparks, 18)}</div>`
        : '<div class="v" style="font-size:15px;color:#5E6656">まだありません</div>'}</div>
    </div>

    <h2>基本データ</h2>
    <div class="tiles2">
      <div><small>種の値段</small><div class="v price">${num(c.seed.price)} 円</div><div class="note">${esc(c.seed.label)}＝${c.blocks > 1 ? `1株（${c.blocks}ブロック）分` : '1ブロック分'}</div></div>
      <div><small>育つまで</small><div class="v">${c.growTurns} ターン</div><div class="note">約${c.growTurns * 2}週間</div></div>
      <div><small>旬の時期</small><div class="v" style="color:#2A6634">${seasonRangeLabel(c.season)}</div></div>
      <div><small>基本の売値</small><div class="v price">${num(c.unitPrice)} 円</div><div class="note">1${unit}あたり・${c.blocks > 1 ? '1株' : '1ブロック'}で約${c.yield.count}${unit}</div></div>
    </div>

    <h2>品質ごとの売値</h2>
    <table class="qt">
      <thead><tr><th scope="col" style="width:22%">品質</th><th scope="col" style="width:40%">光の粒</th><th scope="col" class="r" style="width:38%;font-weight:500">売値（1${unit}）</th></tr></thead>
      <tbody>${QUALITIES.map((q, i) => `<tr><th scope="row" style="font-weight:700${i === 3 ? ';color:#8F3F0B' : ''}">${q.name}</th>
        <td>${q.sparks ? stars(q.sparks) : '<span class="muted" style="font-size:13px">なし</span>'}</td>
        <td class="r"${i === 3 ? ' style="color:#8F3F0B;font-weight:800"' : ''}>${num(Math.round(c.unitPrice * q.priceMultiplier))} 円</td></tr>`).join('')}</tbody>
    </table>

    <h2>季節による値動き</h2>
    <div class="seasons">${SEASONS.map(s => {
      const on = c.season.includes(s.id);
      return `<div class="${on ? 'on' : ''}"><b>${s.name}</b><small>${on ? '旬 ×' + SEASON_PRICE.inSeason : '×' + SEASON_PRICE.offSeason}</small></div>`;
    }).join('')}</div>
    <p class="dt-note">旬は出回る量が多くて安くなる。旬を外すと高く売れる。</p>

    <h2>育て方のヒント</h2>
    <div class="hints">
      <div><div class="sw" style="background:${goodFields[0] ? esc(goodFields[0].colors.top) : '#E4F1E0'}"></div><div>
        <small>得意な土地</small>
        <b>${goodFields.length ? goodFields.map(f => `${esc(f.name)}（${esc(f.soil)}）`).join('・') : 'とくになし'}</b>
        ${goodFields.length ? `<p>収量×${data.fitMultiplier.good}。上位の品質が出やすい</p>` : ''}
        ${badFields.length ? `<p class="bad">苦手：${badFields.map(f => esc(f.name)).join('・')}（収量×${data.fitMultiplier.bad}）</p>` : ''}
      </div></div>
      <div><div class="sw">${ICON.neighbors()}</div><div>
        <small>相性のいいとなりの作物</small>
        <b>${c.goodNeighbors.length ? c.goodNeighbors.map(nameOf).map(esc).join('・') : 'まだ登録されていません'}</b>
        ${c.badNeighbors.length ? `<p class="bad">相性が悪い：${c.badNeighbors.map(nameOf).map(esc).join('・')}</p>` : ''}
      </div></div>
      <div><div class="sw">${ICON.sign()}</div><div>
        <small>収穫どきのサイン</small><b>${esc(c.readySign)}</b>
        ${c.notes ? `<p>${esc(c.notes)}</p>` : ''}
      </div></div>
    </div>

    <h2>雑学</h2>
    <div class="trivia">${ICON.bulb()}<div>${c.trivia.map(t => `<p>${esc(t)}</p>`).join('')}</div></div>
    <div class="dt-end"></div>
  </main>`;
  window.scrollTo(0, 0);
  setupModel(c);
}

/** 回せる低ポリモデル：左右にドラッグ・スワイプでカメラを回す */
function setupModel(crop) {
  const box = document.getElementById('model'), svg = box.querySelector('svg');
  let yaw = DEFAULT_YAW, startX = null, startYaw = 0, raf = 0;
  const draw = () => { setYaw(yaw); svg.innerHTML = cropOnly(crop, 5, 0, 0, 105); resetYaw(); raf = 0; };
  draw();
  box.addEventListener('pointerdown', e => { startX = e.clientX; startYaw = yaw; box.setPointerCapture(e.pointerId); });
  box.addEventListener('pointermove', e => {
    if (startX == null) return;
    yaw = startYaw - (e.clientX - startX) * 0.012;
    if (!raf) raf = requestAnimationFrame(draw);
  });
  const end = () => { startX = null; };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
}
