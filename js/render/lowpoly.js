// 低ポリの作物・土を SVG 文字列で描く。
// docs/visual/lowpoly-reference.js をモジュールにしたもの。形・角度・光・影・ツヤは参考実装のまま。
// 変更点：色は data/crops.json・data/fields.json から受け取る／カメラの横回転（yaw）を変えられる／
//          かぼちゃの「となりのマス」用のモデルを追加。

// ---- 乱数と色 ----
function rng(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
export function darken(c, f) {
  return '#' + hex(c).map(x => ('0' + Math.min(255, Math.round(x * f)).toString(16)).slice(-2)).join('');
}

// ---- 三角形と変形 ----
function T(pts, col) { return { p: pts, c: col }; }
function xf(tris, f) { return tris.map(t => { const n = T(t.p.map(f), t.c); if (t.bias) n.bias = t.bias; return n; }); }
function tr(tris, dx, dy, dz) { return xf(tris, p => [p[0] + dx, p[1] + dy, p[2] + dz]); }
function sc(tris, sx, sy, sz) { return xf(tris, p => [p[0] * sx, p[1] * sy, p[2] * sz]); }
function rx(tris, a) { const c = Math.cos(a), s = Math.sin(a); return xf(tris, p => [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]); }
function ry(tris, a) { const c = Math.cos(a), s = Math.sin(a); return xf(tris, p => [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]); }
function rz(tris, a) { const c = Math.cos(a), s = Math.sin(a); return xf(tris, p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]); }

// ---- 基本の形 ----
function lathe(prof, seg, col, o) {
  o = o || {};
  const R = rng(o.seed || 7), g = [];
  for (let i = 0; i < prof.length; i++) {
    g.push([]);
    for (let j = 0; j < seg; j++) {
      const t = j / seg * Math.PI * 2 + (o.twist || 0) * i;
      const r = prof[i][0] * (o.rib ? 1 + o.rib * Math.cos(o.ribN * t) : 1);
      const jt = (r > 0 && o.jit) ? 1 + (R() - 0.5) * o.jit : 1;
      g[i].push([Math.cos(t) * r * jt, prof[i][1] + (o.jit && r > 0 ? (R() - 0.5) * o.jit * 0.3 : 0), Math.sin(t) * r * jt]);
    }
  }
  const out = [];
  for (let i = 0; i < prof.length - 1; i++) {
    for (let j = 0; j < seg; j++) {
      const k = (j + 1) % seg, cc = typeof col === 'function' ? col(i, j) : col;
      out.push(T([g[i][j], g[i + 1][j], g[i + 1][k]], cc));
      out.push(T([g[i][j], g[i + 1][k], g[i][k]], cc));
    }
  }
  return out;
}
function leaf(len, w, droop, col, col2) {
  const b = [0, 0, 0], L = [-w, len * 0.4, droop * 0.3 + w * 0.25], R = [w, len * 0.4, droop * 0.3 + w * 0.25], M = [0, len * 0.6, droop * 0.6], tp = [0, len, droop];
  return [T([b, L, M], col), T([b, M, R], col2 || col), T([L, tp, M], col), T([M, tp, R], col2 || col)];
}
function stem(len, r, col) { return lathe([[r, 0], [r * 0.8, len]], 4, col); }
function box(w, h, d, col) {
  const x = w / 2, z = d / 2;
  const v = [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [-x, -h, -z], [x, -h, -z], [x, -h, z], [-x, -h, z]];
  const f = [[0, 1, 2, 3], [4, 5, 1, 0], [5, 6, 2, 1], [6, 7, 3, 2], [7, 4, 0, 3]], o = [];
  f.forEach((q, i) => {
    const c = i === 0 ? col[0] : col[1];
    o.push(T([v[q[0]], v[q[1]], v[q[2]]], c));
    o.push(T([v[q[0]], v[q[2]], v[q[3]]], c));
  });
  return o;
}

// ---- カメラと光 ----
// 45°回してから約30°見下ろす。光は左上から。
export const DEFAULT_YAW = Math.PI / 4;
const B = 0.5236;
const LV = (() => { const l = [-0.35, 1, 0.55], m = Math.hypot(l[0], l[1], l[2]); return l.map(x => x / m); })();
let A = DEFAULT_YAW;
let VV = viewVec(A);
function viewVec(a) { return [Math.sin(a) * Math.cos(B), Math.sin(B), Math.cos(a) * Math.cos(B)]; }
/** カメラの横回転を変える（図鑑の回せるモデル用）。描き終えたら resetYaw() で戻す。 */
export function setYaw(a) { A = a; VV = viewVec(a); }
export function resetYaw() { setYaw(DEFAULT_YAW); }

function project(p, cx, cy, S) {
  const x1 = p[0] * Math.cos(A) - p[2] * Math.sin(A), z1 = p[0] * Math.sin(A) + p[2] * Math.cos(A);
  const y2 = p[1] * Math.cos(B) - z1 * Math.sin(B), d = z1 * Math.cos(B) + p[1] * Math.sin(B);
  return [cx + x1 * S, cy - y2 * S, d];
}
/** 地面の点 (x, y, z) を画面の座標にする */
export function P3(x, y, z, cx, cy, S) { const q = project([x, y, z], cx, cy, S); return [q[0], q[1]]; }

export function render(tris, cx, cy, S) {
  const items = tris.map(t => {
    const pr = t.p.map(p => project(p, cx, cy, S));
    const a = t.p[0], b = t.p[1], c = t.p[2];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const m = Math.hypot(n[0], n[1], n[2]) || 1;
    n = n.map(x => x / m);
    if (n[0] * VV[0] + n[1] * VV[1] + n[2] * VV[2] < 0) n = n.map(x => -x);
    // 面ごとの明るさの差は 0.8〜1.1倍に抑える
    const sh = 0.8 + 0.3 * Math.max(0, n[0] * LV[0] + n[1] * LV[1] + n[2] * LV[2]);
    const col = hex(t.c).map(x => Math.min(255, Math.round(x * sh)));
    const d = (pr[0][2] + pr[1][2] + pr[2][2]) / 3 + (t.bias || 0);
    const rgb = 'rgb(' + col.join(',') + ')';
    return { d, s: '<polygon points="' + pr.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ') + '" fill="' + rgb + '" stroke="' + rgb + '" stroke-width="0.6" stroke-linejoin="round"/>' };
  });
  items.sort((p, q) => p.d - q.d);
  return items.map(i => i.s).join('');
}

// ---- 品質の光の粒（4方向にとがった星） ----
export function spark(x, y, r, delay) {
  const k = r * 0.32, cls = delay != null ? ' class="sp" style="animation-delay:' + delay + 's"' : '';
  const f = n => n.toFixed(1);
  return '<g' + cls + '><polygon points="' + [[x, y - r], [x + k, y - k], [x + r, y], [x + k, y + k], [x, y + r], [x - k, y + k], [x - r, y], [x - k, y - k]].map(p => f(p[0]) + ',' + f(p[1])).join(' ') + '" fill="#f2c230"/>' +
    '<polygon points="' + [[x, y - r], [x + k, y - k], [x + r, y], [x, y]].map(p => f(p[0]) + ',' + f(p[1])).join(' ') + '" fill="#ffe27a"/>' +
    '<polygon points="' + [[x, y + r], [x - k, y + k], [x - r, y], [x, y]].map(p => f(p[0]) + ',' + f(p[1])).join(' ') + '" fill="#d9a514"/></g>';
}
/** 品質の光の粒を n 個。anim=true なら 1つずつ現れる */
export function sparks(cx, cy, S, n, anim) {
  const pos = [[-0.72, -1.55, 0.3], [0.72, -1.85, 0.27], [1.08, -0.95, 0.22]];
  let o = '';
  for (let i = 0; i < n && i < pos.length; i++) o += spark(cx + pos[i][0] * S, cy + pos[i][1] * S, pos[i][2] * S, anim ? (0.35 + i * 0.25) : null);
  return o;
}

// ---- 土 ----
const DEFAULT_SOIL = { colors: { top: '#8c7a68', side: '#665748', mound: '#84705c' } };
/** フィールドの色から、乾いた土と水やり後の土の色を作る */
export function soilPalette(field, wetDarken) {
  const f = field || DEFAULT_SOIL, c = f.colors, k = wetDarken || 0.62;
  return {
    top: [c.top, c.side], wet: [darken(c.top, k), darken(c.side, k)],
    mound: c.mound, moundWet: darken(c.mound, k),
    speck: c.speck && f.speckPattern ? { c: c.speck, n: f.speckPattern.count, r: f.speckPattern.size } : null,
  };
}
function tile(soil, wet) {
  const t = box(2, 0.28, 2, wet ? soil.wet : soil.top);
  const SP = soil.speck;
  if (SP) {
    const R = rng(31);
    for (let i = 0; i < SP.n; i++) {
      const x = (R() - 0.5) * 1.8, z = (R() - 0.5) * 1.8, r = SP.r * (0.6 + R() * 0.8), a = R() * 3;
      const c = wet ? darken(SP.c, 0.7) : SP.c;
      const tri = T([[x + Math.cos(a) * r, 0.002, z + Math.sin(a) * r], [x + Math.cos(a + 2.1) * r, 0.002, z + Math.sin(a + 2.1) * r], [x + Math.cos(a + 4.2) * r, 0.002, z + Math.sin(a + 4.2) * r]], c);
      tri.bias = -0.4;
      t.push(tri);
    }
  }
  return t;
}
function mound(soil, wet, s) { s = s || 1; return sc(lathe([[0.62, 0], [0.5, 0.1], [0.25, 0.17], [0, 0.19]], 8, wet ? soil.moundWet : soil.mound, { jit: 0.12, seed: 3 }), s, s, s); }
function seedMound(soil, wet, s) {
  s = s || 1;
  return mound(soil, wet, s).concat(lathe([[0.09, 0.2 * s + 0.004], [0, 0.2 * s + 0.004]], 6, '#3a2616').map(t => { t.bias = 0.5; return t; }));
}
function fan(n, len, w, tilt, droop, cols, y, seed, az0) {
  const R = rng(seed || 5); let o = [];
  for (let i = 0; i < n; i++) {
    let l = leaf(len * (0.85 + R() * 0.3), w, droop, cols[i % cols.length], cols[(i + 1) % cols.length]);
    l = rx(l, tilt + (R() - 0.5) * 0.25);
    l = ry(l, (az0 || 0) + i / n * Math.PI * 2 + R() * 0.4);
    o = o.concat(tr(l, 0, y || 0, 0));
  }
  return o;
}
function flower(col, c2) { let o = []; for (let i = 0; i < 5; i++) o = o.concat(ry(rx(leaf(0.16, 0.08, 0.02, col, c2), 1.0), i / 5 * Math.PI * 2)); return o; }

// ---- 作物の形 ----
// 色は crops.json の colors。足りない色は参考実装の色を使う。
const G2_DEFAULT = '#38b04a';
function palette(crop) {
  const c = crop.colors || {};
  const G1 = c.leaf || '#62d64c';
  return {
    G1, G2: c.leafDark || G2_DEFAULT,
    Y1: c.leafReady || '#ecd43a', Y2: c.leafReadyDark || '#d0b426',
    body: c.body || '#ff8418', bodyLight: c.bodyLight || c.body, stem: c.stem || '#7a5a2e',
  };
}
function carrotBody(P) { return lathe([[0, -0.95], [0.07, -0.65], [0.13, -0.3], [0.17, 0], [0.15, 0.1], [0.06, 0.15], [0, 0.15]], 7, P.body, { seed: 11, jit: 0.06 }); }
function potatoBody(P, s, seed) { const p = []; const n = 5; for (let i = 0; i <= n; i++) { const f = i / n * Math.PI; p.push([Math.sin(f) * 0.3, -Math.cos(f) * 0.24]); } return sc(lathe(p, 7, P.body, { jit: 0.18, seed: seed || 9 }), 1.3 * s, s, s); }
function sweetBody(P, s, seed) { return sc(rz(lathe([[0, -0.55], [0.1, -0.38], [0.16, -0.1], [0.15, 0.2], [0.08, 0.42], [0, 0.55]], 7, P.body, { jit: 0.1, seed: seed || 4 }), Math.PI / 2), s, s, s); }
function pumpkinBody(P, s, stemCol) {
  const p = []; const n = 6;
  for (let i = 0; i <= n; i++) { const f = i / n * Math.PI; p.push([Math.sin(f) * 0.5, (1 - Math.cos(f)) * 0.3]); }
  const b = lathe(p, 12, (i, j) => j % 2 ? P.body : P.bodyLight, { rib: 0.07, ribN: 6 });
  const st = tr(rz(stem(0.18, 0.05, stemCol), 0.25), 0, 0.58, 0);
  return sc(b.concat(st), s, s, s);
}

// 各作物 6段階：0 種まき / 1 発芽 / 2 本葉 / 3 成長・開花 / 4 収穫どき / 5 収穫
const MODELS = {
  carrot: [
    (P, so, w) => seedMound(so, w),
    (P, so, w) => mound(so, w).concat(fan(2, 0.32, 0.05, 0.5, 0.05, [P.G1, P.G2], 0.17, 2)),
    (P, so, w) => mound(so, w).concat(fan(4, 0.5, 0.06, 0.45, 0.08, [P.G1, P.G2], 0.17, 3)),
    (P, so, w) => mound(so, w).concat(fan(6, 0.75, 0.07, 0.4, 0.12, [P.G1, P.G2], 0.17, 4)),
    (P, so, w) => mound(so, w).concat(tr(lathe([[0.15, -0.1], [0.18, 0], [0.16, 0.1], [0.07, 0.15], [0, 0.15]], 7, P.body, { seed: 11, jit: 0.06 }), 0, 0.15, 0), fan(7, 0.9, 0.08, 0.42, 0.15, [P.G1, P.G2], 0.28, 5)),
    (P) => { const c = carrotBody(P).concat(fan(5, 0.7, 0.07, 0.35, 0.1, [P.G1, P.G2], 0.12, 6)); return tr(rx(rz(c, 1.35), 0.3), 0.15, 0.32, 0); },
  ],
  potato: [
    (P, so, w) => seedMound(so, w, 1.2),
    (P, so, w) => mound(so, w, 1.2).concat(fan(3, 0.25, 0.09, 0.7, 0.05, [P.G1, P.G2], 0.2, 2)),
    (P, so, w) => mound(so, w, 1.2).concat(tr(stem(0.2, 0.03, P.G2), 0, 0.2, 0), fan(5, 0.35, 0.12, 0.85, 0.08, [P.G1, P.G2], 0.36, 3)),
    (P, so, w) => mound(so, w, 1.25).concat(tr(stem(0.35, 0.035, P.G2), 0, 0.2, 0), fan(7, 0.45, 0.14, 0.95, 0.1, [P.G1, P.G2], 0.4, 4), tr(flower('#f4f0ff', '#d8cdf0'), 0.05, 0.58, 0.05), tr(flower('#f4f0ff', '#d8cdf0'), -0.15, 0.5, -0.1)),
    (P, so, w) => mound(so, w, 1.3).concat(tr(stem(0.3, 0.035, P.Y2), 0, 0.2, 0), fan(8, 0.48, 0.14, 1.15, 0.12, [P.Y1, P.Y2, '#9aa848'], 0.42, 5)),
    (P) => tr(potatoBody(P, 1.2, 9), 0.18, 0.3, -0.18).concat(tr(potatoBody(P, 1, 13), -0.36, 0.26, 0.15), tr(potatoBody(P, 0.85, 21), 0.22, 0.23, 0.42)),
  ],
  sweet_potato: [
    (P, so, w) => seedMound(so, w),
    (P, so, w) => mound(so, w).concat(tr(stem(0.12, 0.025, P.G2), 0, 0.17, 0), fan(2, 0.2, 0.12, 0.8, 0.02, [P.G1, P.G2], 0.28, 2)),
    (P, so, w) => mound(so, w).concat(tr(rz(stem(0.4, 0.025, P.G2), 1.3), 0, 0.18, 0), tr(rx(leaf(0.22, 0.13, 0.02, P.G1, P.G2), 0.3), -0.38, 0.15, 0), fan(2, 0.22, 0.13, 0.7, 0.02, [P.G1, P.G2], 0.22, 3)),
    (P, so, w) => {
      let o = mound(so, w);
      [0, 2.1, 4.2].forEach(a => {
        o = o.concat(tr(ry(rz(stem(0.6, 0.035, P.G2), 1.45), a), 0, 0.16, 0));
        for (let k = 1; k <= 2; k++) { const r = k * 0.28; o = o.concat(tr(ry(rx(leaf(0.26, 0.17, 0.03, P.G1, P.G2), 0.75), a + k), Math.cos(-a) * r, 0.14 - k * 0.03, Math.sin(-a) * r)); }
      });
      return o;
    },
    (P, so, w) => {
      let o = mound(so, w).concat(tr(sweetBody(P, 0.55, 4), 0, 0.13, 0));
      [0, 1.25, 2.5, 3.75, 5].forEach(a => {
        o = o.concat(tr(ry(rz(stem(0.85, 0.035, P.G2), 1.5), a), 0, 0.12, 0));
        for (let k = 1; k <= 3; k++) { const r = k * 0.27; o = o.concat(tr(ry(rx(leaf(0.26, 0.17, 0.03, P.G1, P.G2), 0.75), a + k * 0.7), Math.cos(-a) * r, 0.1 - k * 0.02, Math.sin(-a) * r)); }
      });
      return o;
    },
    (P) => tr(sweetBody(P, 1, 4), -0.1, 0.3, -0.15).concat(tr(ry(sweetBody(P, 0.85, 8), 0.9), 0.32, 0.27, 0.3)),
  ],
  pumpkin: [
    (P, so, w) => seedMound(so, w),
    (P, so, w) => mound(so, w).concat(tr(stem(0.1, 0.025, P.G2), 0, 0.17, 0), fan(2, 0.22, 0.12, 1.0, 0.02, [P.G1, P.G2], 0.26, 2)),
    (P, so, w) => mound(so, w).concat(tr(stem(0.15, 0.03, P.G2), 0, 0.17, 0), fan(3, 0.4, 0.22, 1.1, 0.05, [P.G1, P.G2], 0.3, 3)),
    (P, so, w) => mound(so, w).concat(tr(rz(stem(0.8, 0.03, P.G2), 1.45), 0, 0.15, 0.1), fan(4, 0.5, 0.28, 1.15, 0.06, [P.G1, P.G2], 0.3, 4), tr(ry(rx(leaf(0.45, 0.25, 0.05, P.G1, P.G2), 0.9), 2), 0.55, 0.1, 0.1), tr(flower('#f7c531', '#e0a91c'), 0.4, 0.25, 0.25)),
    (P) => {
      const a = Math.PI * 0.75; let o = tr(ry(rz(stem(0.95, 0.035, P.G2), -1.5), a), 0, 0.06, 0);
      [[0.35, 0], [0.7, 1.3], [0.55, -1.6]].forEach((q, i) => { const x = -0.71 * q[0], z = -0.71 * q[0]; o = o.concat(tr(ry(rx(leaf(0.5 - i * 0.05, 0.28, 0.05, P.G1, P.G2), 0.9), a + q[1]), x + (i === 2 ? 0.3 : 0), 0.05, z - (i === 2 ? 0.3 : 0))); });
      return o.concat(tr(pumpkinBody(P, 0.95, '#b3a17e'), 0.15, 0.02, 0.2));
    },
    (P) => tr(pumpkinBody(P, 1.05, P.stem), 0, 0.02, 0),
  ],
};

// 形が用意されていない作物（データだけ追加した作物）の仮の形。
// 仮: 新しい作物の専用モデルを作るまでは、根菜は「にんじん型」、実のなる作物は「かぼちゃ型」で色だけ変えて描く
function modelFor(crop) { return MODELS[crop.id] || (crop.type === 'fruit' ? MODELS.pumpkin : MODELS.carrot); }

// ---- 2ブロック使う作物（かぼちゃ）の描き方 ----
// 株は1マス目に、つると実は2マス目（となり）に広がる。dir = となりのマスへの向き [dx, dz]（ワールド座標）。
function dirYaw(dir) { return Math.atan2(dir[1], -dir[0]); } // 「-x 方向」を dir に向ける回転
function spreadAnchor(crop, stage, so, w, dir) {
  const P = palette(crop), M = modelFor(crop);
  if (stage <= 2 || stage >= 5) return M[Math.min(stage, 5)](P, so, w);
  const a = dirYaw(dir);
  // 株もと：盛り土と葉、となりのマスへ伸びるつる
  let o = mound(so, w).concat(fan(stage === 3 ? 4 : 3, 0.5, 0.28, 1.15, 0.06, [P.G1, P.G2], 0.3, 4));
  o = o.concat(tr(ry(rz(stem(1.15, 0.035, P.G2), 1.5), a), 0, 0.14, 0));
  if (stage === 3) o = o.concat(tr(flower('#f7c531', '#e0a91c'), 0.25, 0.3, -0.2));
  return o;
}
function spreadPartner(crop, stage, so, w, dir) {
  // dir はとなり（このマス）から株もとへの向き
  const P = palette(crop);
  if (stage < 3 || stage >= 5) return [];
  const a = dirYaw(dir);
  let o = tr(ry(rz(stem(1.0, 0.035, P.G2), 1.5), a), 0, 0.06, 0); // 株もとから伸びてきたつる
  const leaves = [[0.35, 0.4, 0.5], [-0.35, -0.2, -1.1], [0.1, 0.45, 2.4]];
  leaves.forEach((q, i) => { o = o.concat(tr(ry(rx(leaf(0.45 - i * 0.04, 0.26, 0.05, P.G1, P.G2), 0.9), q[2]), q[0], 0.05, q[1])); });
  if (stage === 3) o = o.concat(tr(flower('#f7c531', '#e0a91c'), -0.1, 0.22, 0.1));
  else o = o.concat(tr(pumpkinBody(P, 0.95, '#b3a17e'), 0.05, 0.02, -0.05)); // 収穫どき：地上で実が育ち、ヘタが枯れた色
  return o;
}

// ---- 影とツヤ ----
function shadow(cx, cy, S) {
  const p = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.5 + 0.05;
    const x1 = x * Math.cos(A) - z * Math.sin(A), z1 = x * Math.sin(A) + z * Math.cos(A);
    p.push((cx + x1 * S).toFixed(1) + ',' + (cy + z1 * Math.sin(B) * S).toFixed(1));
  }
  return '<polygon points="' + p.join(' ') + '" fill="#000" fill-opacity="0.22"/>';
}
function diamond(c, w, h, op) {
  return '<polygon points="' + (c[0] - w).toFixed(1) + ',' + c[1].toFixed(1) + ' ' + c[0].toFixed(1) + ',' + (c[1] - h).toFixed(1) + ' ' + (c[0] + w).toFixed(1) + ',' + c[1].toFixed(1) + ' ' + c[0].toFixed(1) + ',' + (c[1] + h).toFixed(1) + '" fill="#fff" fill-opacity="' + op + '"/>';
}
// 水やり後：うっすら明るいムラと、白い小さなきらめき
function sheen(cx, cy, S, hasMound) {
  const R = rng(77); let o = '';
  for (let i = 0; i < 3; i++) {
    const x = (R() - 0.5) * 1.3, z = (R() - 0.5) * 1.3, p = [];
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, q = P3(x + Math.cos(a) * (0.28 + R() * 0.08), 0, z + Math.sin(a) * (0.2 + R() * 0.06), cx, cy, S); p.push(q[0].toFixed(1) + ',' + q[1].toFixed(1)); }
    o += '<polygon points="' + p.join(' ') + '" fill="#fff" fill-opacity="0.07"/>';
  }
  for (let i = 0; i < 16; i++) {
    const x = (R() - 0.5) * 1.85, z = (R() - 0.5) * 1.85; let y = 0;
    if (hasMound && Math.hypot(x, z) < 0.6) y = 0.19 * (1 - Math.hypot(x, z) / 0.62) + 0.01;
    const c = P3(x, y, z, cx, cy, S), w = S * (0.04 + R() * 0.05);
    o += diamond(c, w, w * 0.32, (0.35 + R() * 0.3).toFixed(2));
  }
  return o;
}
function moundSheen(cx, cy, S) {
  const R = rng(91); let o = '';
  for (let i = 0; i < 5; i++) {
    const a = R() * Math.PI * 2, r = 0.2 + R() * 0.3, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 0.19 * (1 - r / 0.62) + 0.015;
    const c = P3(x, y, z, cx, cy, S), w = S * (0.04 + R() * 0.04);
    o += diamond(c, w, w * 0.32, 0.5);
  }
  return o;
}

// ---- まとめて描く ----
/** 土のブロックだけ */
export function soilTile(soil, wet, cx, cy, S) { return render(tile(soil, wet), cx, cy, S) + (wet ? sheen(cx, cy, S, false) : ''); }

/**
 * ブロックの上の作物（影つき）。plant が null なら何も描かない。
 * plant = { crop, stage, role: 'single'|'anchor'|'partner', dir }
 */
export function cropOnTile(plant, soil, wet, cx, cy, S) {
  if (!plant) return '';
  const { crop, stage, role, dir } = plant;
  let tris;
  if (role === 'anchor') tris = spreadAnchor(crop, stage, soil, wet, dir);
  else if (role === 'partner') tris = spreadPartner(crop, stage, soil, wet, dir);
  else tris = modelFor(crop)[stage](palette(crop), soil, wet);
  if (!tris.length) return '';
  const hasMound = role !== 'partner' && stage < 5 && !(role !== 'anchor' && crop.type === 'fruit' && stage === 4);
  return shadow(cx, cy, S) + render(tris, cx, cy, S) + (wet && hasMound ? moundSheen(cx, cy, S) : '');
}

/** 1ブロック分の見本（図鑑のカード・シートの絵）：土＋作物 */
export function scene(crop, stage, field, wet, cx, cy, S, wetDarken) {
  const soil = soilPalette(field, wetDarken);
  return soilTile(soil, wet, cx, cy, S) + cropOnTile({ crop, stage, role: 'single' }, soil, wet, cx, cy, S);
}

/** 作物だけ（回せるモデル用）。影つき */
export function cropOnly(crop, stage, cx, cy, S) {
  const soil = soilPalette(null);
  return shadow(cx, cy, S) + render(modelFor(crop)[stage](palette(crop), soil, false), cx, cy, S);
}

export const STAGE_LABELS = ['種まき', '発芽', '本葉', '成長・開花', '収穫どき', '収穫'];
