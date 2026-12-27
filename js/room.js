// 室內展間共用的房體、燈具、看板與腳架
import * as T from '../vendor/three.js';
import { Batch, sign, FONT, wrap } from './core/kit.js';
export function room(b, w, d, h, o = {}) {
  const wall = o.wall || '#6e5a45', y = 0; b.box(w, .3, d, o.floor || '#77736a', 0, y - .15, 0, { m: o.fm || 'ground' });
  for (let x = -w / 2; x < w / 2 - .01; x += .5) b.box(.48, h, .1, wall, x + .25, h / 2, -d / 2, { m: 'wood', j: .16 }); for (const s of [-1, 1]) for (let z = -d / 2; z < d / 2 - .01; z += .5) b.box(.1, h, .48, wall, s * w / 2, h / 2, z + .25, { m: 'wood', j: .16 });
  for (let x = -w / 2; x <= w / 2 + .1; x += w / Math.round(w / 5)) { b.box(.26, h, .26, '#4b3a2c', x, h / 2, -d / 2 + .18, { m: 'wood' }).box(.2, .26, d, '#4b3a2c', x, h - .1, 0, { m: 'wood' }).rod([x, h - .2, -d / 2], [x, h + 1.8, 0], .09, '#4b3a2c', { m: 'wood', sq: 1 }).rod([x, h - .2, d / 2], [x, h + 1.8, 0], .09, '#4b3a2c', { m: 'wood', sq: 1 }).box(.14, 1.9, .14, '#4b3a2c', x, h + .9, 0, { m: 'wood' }); }
  b.box(w, .18, .18, '#4b3a2c', 0, h + 1.8, 0, { m: 'wood' }).ext([[-d / 2 - .8, -.25], [0, 1.95], [0, 2.07], [-d / 2 - .8, -.13]], w + 1, '#5c6462', 0, h, 0, { ry: -Math.PI / 2, m: 'metal' });
}
export function win(b, x, y, z, w, h, ry = 0) { b.at(x, y, z, ry, b => { b.box(w, h, .06, '#dfeef2', 0, 0, .04, { m: 'glow' }).box(w + .16, .1, .12, '#3f3125', 0, h / 2, .06, { m: 'wood' }).box(w + .16, .1, .12, '#3f3125', 0, -h / 2, .06, { m: 'wood' }); for (let i = 0; i <= 3; i++) b.box(.07, h, .1, '#3f3125', -w / 2 + i * w / 3, 0, .06, { m: 'wood' }); b.box(w, .06, .1, '#3f3125', 0, 0, .06, { m: 'wood' }); }); }
export function lamp(b, x, y, z, l = 1.2) { b.cyl(.012, .012, l, '#222', x, y + l / 2, z, { seg: 5 }).cone(.32, .22, '#2f4a40', x, y, z, { seg: 18, m: 'metal' }).sph(.09, '#fff0c9', x, y - .09, z, { m: 'glow', seg: 8 }); }
/** 解說牌：標題加短文 */
export function board(title, text, w = 1.7, h = 1.1, o = {}) {
  const m = sign(w, h, (x, W, H) => { x.fillStyle = o.bg || '#f3f1e8'; x.fillRect(0, 0, W, H); x.fillStyle = o.ac || '#b8261c'; x.fillRect(0, 0, W, .07); const f = o.fs || W * .052; x.fillStyle = '#1c2a25'; x.font = `800 ${f * 1.4}px ${FONT}`; x.fillText(title, .13, .1 + f * 1.75); x.font = `500 ${f}px ${FONT}`; wrap(x, text, .13, .1 + f * 3.55, W - .24, f * 1.5); }, { res: 300, side: 2 }); return m;
}
