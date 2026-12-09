// 起動・セーブ・画面の切りかえ（#/ ゲーム、#/zukan 図鑑一覧、#/zukan/作物id 詳細）
import { loadData } from './data.js';
import * as G from './rules/game.js';
import { renderGame, resetGameUi } from './ui/game-screen.js';
import { renderZukanList, renderZukanDetail } from './ui/zukan.js';
import { closeSheet, hideToast } from './ui/common.js';

const SAVE_KEY = 'farm-layout-game/save';

function loadSave(data) {
  try { return G.restore(JSON.parse(localStorage.getItem(SAVE_KEY)), data); } catch { return null; }
}

async function boot() {
  let data;
  try { data = await loadData(); }
  catch (e) {
    document.getElementById('app').innerHTML = '<p class="loading">データを読み込めませんでした。通信を確かめて、もう一度ひらいてください。</p>';
    console.error(e);
    return;
  }
  const ctx = {
    data,
    state: loadSave(data) || G.newGame(data),
    save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(ctx.state)); } catch (e) { console.warn('セーブできませんでした', e); } },
    reset() { ctx.state = G.newGame(data); resetGameUi(); ctx.save(); route(); },
  };
  ctx.save();
  function route() {
    closeSheet();
    hideToast();
    const h = location.hash.replace(/^#\/?/, '');
    const parts = h.split('/').filter(Boolean).map(decodeURIComponent);
    if (parts[0] === 'zukan' && parts[1]) renderZukanDetail(ctx, parts[1]);
    else if (parts[0] === 'zukan') renderZukanList(ctx);
    else renderGame(ctx);
  }
  window.addEventListener('hashchange', route);
  route();
}

boot();
