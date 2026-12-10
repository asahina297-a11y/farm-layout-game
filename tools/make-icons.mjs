// ホーム画面のアイコン（icons/icon-180.png・192・512）を、低ポリのにんじんから作る。
// 使い方：node tools/make-icons.mjs （Playwright と Chromium が要る）
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { scene } from '../js/render/lowpoly.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = new URL('..', import.meta.url);
const crops = JSON.parse(readFileSync(new URL('data/crops.json', root))).crops;
const fields = JSON.parse(readFileSync(new URL('data/fields.json', root)));
const carrot = crops.find(c => c.id === 'carrot');
const inner = scene(carrot, 5, fields.fields[0], false, 0, 0, 100, fields.wetDarken);
// 角丸はOS側でつくので、背景は四角いまま全面をぬる。余白はマスク（丸め）で切れないように広めにとる
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-200 -190 400 400"><rect x="-200" y="-190" width="400" height="400" fill="#DCE6D2"/><g transform="translate(0,-5) scale(1.22)">${inner}</g></svg>`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const size of [180, 192, 512]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: new URL(`icons/icon-${size}.png`, root).pathname, omitBackground: false });
}
await browser.close();
console.log('icons/ にアイコンを書き出しました');
