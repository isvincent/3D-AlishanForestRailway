// 幾何工具：把許多小零件合併成少量網格，並提供人物、看板、螢幕等共用元件
import * as T from '../../vendor/three.js';

/* ---------- 材質 ---------- */
const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
/** 在材質上加一層程序化顆粒，讓純色表面有使用痕跡 */
export function grain(mat, scale = 3, amt = .22, stretch = [1, 1, 1]) {
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\nvLP=(instanceMatrix*vec4(position,1.)).xyz;\n#else\nvLP=position;\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {vec3 q=vLP*vec3(${stretch.map(v => (v * scale).toFixed(3)).join(',')});
      float n=vn(q)*.6+vn(q*4.3)*.4; diffuseColor.rgb*=1.+(n-.5)*${(amt * 2).toFixed(3)};}`);
  };
  mat.customProgramCacheKey = () => `g${scale}_${amt}_${stretch}`;
  return mat;
}
const std = (o, ...g) => grain(new T.MeshStandardMaterial({ vertexColors: true, ...o }), ...g);
export const M = {
  std: std({ roughness: .82, metalness: 0 }, 5, .1),
  wood: std({ roughness: .8 }, 9, .3, [1, .12, 1]),
  plank: std({ roughness: .8 }, 9, .28, [.12, 1, 1]),
  metal: std({ roughness: .42, metalness: .65 }, 4, .13),
  chrome: std({ roughness: .2, metalness: .9 }, 4, .04),
  paint: std({ roughness: .36, metalness: .12 }, 2.2, .06),
  ground: std({ roughness: 1 }, 1.4, .3),
  leaf: grain(new T.MeshLambertMaterial({ vertexColors: true, side: 2 }), 1.6, .3),
  flat: new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  glow: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  glass: new T.MeshStandardMaterial({ vertexColors: true, roughness: .08, metalness: .3, transparent: true, opacity: .32, depthWrite: false }),
};

/* ---------- 批次合併 ---------- */
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(), _n = new T.Matrix3(), _v = new T.Vector3(), _c = new T.Color();
const cache = new Map();
const cached = (k, f) => cache.get(k) || (cache.set(k, f()), cache.get(k));
export class Batch {
  constructor() { this.g = {}; this.stack = [new T.Matrix4()]; }
  /** 在局部座標中繪製一組零件 */
  at(x, y, z, r, fn, s = 1) {
    const [rx, ry, rz] = Array.isArray(r) ? r : [0, r || 0, 0];
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s));
    this.stack.push(this.stack.at(-1).clone().multiply(m)); fn(this); this.stack.pop(); return this;
  }
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)), _s.set(o.sx || o.s || 1, o.sy || o.s || 1, o.sz || o.s || 1));
    _m.premultiply(this.stack.at(-1)); _n.getNormalMatrix(_m);
    const b = this.g[o.m || 'std'] ||= { p: [], n: [], c: [], i: [], k: 0 };
    const P = geo.attributes.position, N = geo.attributes.normal, flip = _m.determinant() < 0;
    _c.set(color); const j = o.j || 0, j0 = 1 + (Math.random() - .5) * j;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); b.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); b.n.push(_v.x, _v.y, _v.z);
      b.c.push(_c.r * j0, _c.g * j0, _c.b * j0);
    }
    const I = geo.index, L = I ? I.count : P.count;
    for (let i = 0; i < L; i += 3) {
      const a = I ? I.getX(i) : i, d = I ? I.getX(i + 1) : i + 1, e = I ? I.getX(i + 2) : i + 2;
      flip ? b.i.push(b.k + a, b.k + e, b.k + d) : b.i.push(b.k + a, b.k + d, b.k + e);
    }
    b.k += P.count; return this;
  }
  box(w, h, d, c, x, y, z, o = {}) { return this.add(cached('box', () => new T.BoxGeometry(1, 1, 1)), c, x, y, z, { ...o, sx: w, sy: h, sz: d }); }
  cyl(rt, rb, h, c, x, y, z, o = {}) { const s = o.seg || 14; const k = rb ? rt / rb : 1; return this.add(cached(`c${k.toFixed(3)}_${s}_${!!o.open}`, () => new T.CylinderGeometry(rb ? k : 1, rb ? 1 : 0, 1, s, 1, !!o.open)), c, x, y, z, { ...o, sx: rb || rt, sy: h, sz: rb || rt }); }
  cone(r, h, c, x, y, z, o = {}) { const s = o.seg || 10; return this.add(cached('k' + s, () => new T.ConeGeometry(1, 1, s)), c, x, y, z, { ...o, sx: r, sy: h, sz: r }); }
  sph(r, c, x, y, z, o = {}) { const s = o.seg || 14; return this.add(cached('s' + s, () => new T.SphereGeometry(1, s, Math.ceil(s * .7))), c, x, y, z, { ...o, sx: r * (o.sx || 1), sy: r * (o.sy || 1), sz: r * (o.sz || 1) }); }
  tor(r, t, c, x, y, z, o = {}) { return this.add(cached(`t${r}_${t}_${o.seg || 24}_${o.arc || 0}`, () => new T.TorusGeometry(r, t, 8, o.seg || 24, o.arc || Math.PI * 2)), c, x, y, z, o); }
  tube(pts, r, c, o = {}) { const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), !!o.closed, 'catmullrom', o.tension ?? .5); return this.add(new T.TubeGeometry(cv, o.n || pts.length * 5, r, o.seg || 7, !!o.closed), c, 0, 0, 0, o); }
  lathe(pts, c, x, y, z, o = {}) { return this.add(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), o.seg || 20), c, x, y, z, o); }
  /** 以 XY 平面多邊形擠出，中心在 z=0 */
  ext(pts, d, c, x, y, z, o = {}) { const g = new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return this.add(g, c, x, y, z, o); }
  /** 兩點之間的桿件 */
  rod(a, b, r, c, o = {}) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()), e = new T.Euler().setFromQuaternion(q), mid = A.add(B).multiplyScalar(.5);
    const oo = { ...o, rx: e.x, ry: e.y, rz: e.z };
    return o.sq ? this.box(r * 2, d.length(), r * 2, c, mid.x, mid.y, mid.z, oo) : this.cyl(r, r, d.length(), c, mid.x, mid.y, mid.z, { seg: 7, ...oo });
  }
  /** 雙斜屋頂：脊線沿 x 方向 */
  roof(w, h, d, c, x, y, z, o = {}) { const t = o.t || .12, hd = d / 2; return this.ext([[-hd, 0], [0, h], [hd, 0], [hd, t * 1.4], [0, h + t * 1.4], [-hd, t * 1.4]].map(p => [p[0], p[1]]), w, c, x, y, z, { ...o, ry: (o.ry || 0) + Math.PI / 2 }); }
  geos() { const out = {}; for (const k in this.g) { const b = this.g[k], g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i); out[k] = g; } return out; }
  build(o = {}) {
    const G = new T.Group(), gs = this.geos();
    for (const k in gs) { const m = new T.Mesh(gs[k], o.mats?.[k] || M[k]); m.castShadow = o.cast !== false && k !== 'glow' && k !== 'glass'; m.receiveShadow = o.recv !== false && k !== 'glow'; if (k === 'glass') m.renderOrder = 2; G.add(m); }
    return G;
  }
  /** 只有單一材質時，取得可用於 InstancedMesh 的幾何 */
  one() { return Object.values(this.geos())[0]; }
}

/* ---------- 亂數與雜訊 ---------- */
export function rng(seed = 1) { let a = seed; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise2(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hh(i, j) * (1 - u) + hh(i + 1, j) * u) * (1 - v) + (hh(i, j + 1) * (1 - u) + hh(i + 1, j + 1) * u) * v; }
export const fbm = (x, y, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise2(x, y); x = x * 2.03 + 11; y = y * 2.03 + 7; a *= .5; } return s; };
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export function interp(tab, x, k = 1) { if (x <= tab[0][0]) return tab[0][k]; for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) return lerp(tab[i - 1][k], tab[i][k], (x - tab[i - 1][0]) / (tab[i][0] - tab[i - 1][0])); return tab.at(-1)[k]; }

/* ---------- 文字貼圖 ---------- */
export const FONT = '"Site Sans","Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif';
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.userData = { ctx: x, w, h }; return t;
}
export function wrap(x, text, l, t, max, lh) { let line = ''; for (const ch of text.match(/[\x21-\x7e]+|[^]/g) || []) { if (ch === '\n' || x.measureText(line + ch).width > max) { x.fillText(line, l, t); t += lh; line = ch === '\n' ? '' : ch; } else line += ch; } x.fillText(line, l, t); return t + lh; }
/** 畫面上固定大小的標籤 */
export function label(text, o = {}) {
  const sub = o.sub, pad = 22, f1 = 40, f2 = 26, k = document.createElement('canvas').getContext('2d');
  k.font = `700 ${f1}px ${FONT}`; let w = k.measureText(text).width; if (sub) { k.font = `500 ${f2}px ${FONT}`; w = Math.max(w, k.measureText(sub).width); }
  w = Math.ceil(w + pad * 2); const h = sub ? 106 : 66, H = h + 18;
  const t = canvasTex(w, H, x => {
    x.fillStyle = o.bg || 'rgba(14,28,24,.9)'; x.beginPath(); x.roundRect(0, 0, w, h, 10); x.fill();
    x.beginPath(); x.moveTo(w / 2 - 13, h - 1); x.lineTo(w / 2, H); x.lineTo(w / 2 + 13, h - 1); x.fill();
    x.textAlign = 'center'; x.fillStyle = o.fg || '#fff'; x.font = `700 ${f1}px ${FONT}`; x.fillText(text, w / 2, 47);
    if (sub) { x.fillStyle = o.fg2 || '#f4c24a'; x.font = `500 ${f2}px ${FONT}`; x.fillText(sub, w / 2, 86); }
  });
  const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: !!o.depth, depthWrite: false, sizeAttenuation: false, transparent: true, toneMapped: false, fog: false }));
  const u = (o.size || .03) / 66; s.scale.set(w * u, H * u, 1); s.center.set(.5, 0); s.renderOrder = 10; s.position.set(...(o.pos || [0, 0, 0])); s.userData.label = true; return s;
}
/** 貼在場景中的平面告示牌 */
export function sign(w, h, draw, o = {}) {
  const r = o.res || 256, t = canvasTex(Math.round(w * r), Math.round(h * r), (x, W, H) => { x.scale(r, r); draw(x, w, h); });
  const m = new T.Mesh(new T.PlaneGeometry(w, h), o.lit === false ? new T.MeshBasicMaterial({ map: t, toneMapped: false, side: o.side || 0 }) : new T.MeshStandardMaterial({ map: t, roughness: .6, side: o.side || 0 })); return m;
}
/** 會更新的顯示器：draw(ctx, 寬, 高, 時間) */
export function screen(w, h, px, draw, fps = 6) {
  const H = Math.round(px * h / w), t = canvasTex(px, H, x => draw(x, px, H, 0));
  t.generateMipmaps = false; t.minFilter = T.LinearFilter;
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, toneMapped: false })); let last = -1;
  m.tick = time => { if (time - last < 1 / fps && time >= last) return; last = time; draw(t.userData.ctx, px, H, time); t.needsUpdate = true; };
  return m;
}
/** 圓形指針儀表，畫在 2D 畫布上 */
export function gauge(x, cx, cy, r, v, o) {
  const { min = 0, max = 100, unit = '', name = '', step = 20, red } = o, a0 = Math.PI * .75, a1 = Math.PI * 2.25, A = q => lerp(a0, a1, clamp((q - min) / (max - min)));
  x.save(); x.lineCap = 'butt'; x.fillStyle = o.face || '#f6f3ea'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.lineWidth = r * .09; x.strokeStyle = o.rim || '#b08a3c'; x.stroke();
  if (red) { x.strokeStyle = '#d8412f'; x.lineWidth = r * .07; x.beginPath(); x.arc(cx, cy, r * .85, A(red[0]), A(red[1])); x.stroke(); }
  x.fillStyle = x.strokeStyle = o.ink || '#1c2523'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let q = min; q <= max + 1e-6; q += step / 2) { const a = A(q), big = Math.abs((q - min) / step - Math.round((q - min) / step)) < .01; x.lineWidth = r * (big ? .035 : .018); x.beginPath(); x.moveTo(cx + Math.cos(a) * r * .88, cy + Math.sin(a) * r * .88); x.lineTo(cx + Math.cos(a) * r * (big ? .74 : .8), cy + Math.sin(a) * r * (big ? .74 : .8)); x.stroke(); if (big) { x.font = `600 ${r * .17}px ${FONT}`; x.fillText(Math.round(q * 10) / 10, cx + Math.cos(a) * r * .57, cy + Math.sin(a) * r * .57); } }
  x.font = `700 ${r * .17}px ${FONT}`; x.fillText(name, cx, cy + r * .36); x.font = `500 ${r * .14}px ${FONT}`; x.fillText(unit, cx, cy + r * .56);
  const a = A(v); x.strokeStyle = '#d8412f'; x.lineWidth = r * .05; x.beginPath(); x.moveTo(cx - Math.cos(a) * r * .16, cy - Math.sin(a) * r * .16); x.lineTo(cx + Math.cos(a) * r * .76, cy + Math.sin(a) * r * .76); x.stroke(); x.fillStyle = '#2a2f2e'; x.beginPath(); x.arc(cx, cy, r * .08, 0, 7); x.fill(); x.restore();
}

/* ---------- 人物 ---------- */
/** o: skin, top, pants, hat(cap|straw|helm|bucket), hatC, hair(short|long|bun), vest, bag, item, h, pose */
export function person(o = {}) {
  const g = new T.Group(), skin = o.skin || '#e0ac86', top = o.top || '#3f6f8f', pants = o.pants || '#39424e', H = o.h || 1.68, hairC = o.hairC || '#241c19', shoe = o.shoe || '#2a2523';
  const body = new Batch();
  if (o.skirt) { body.cyl(.17, .27, .5, pants, 0, .72, 0, { seg: 12 }); for (const s of [-1, 1]) { body.cyl(.055, .045, .5, skin, s * .09, .28, 0, { seg: 8 }); body.box(.1, .07, .23, shoe, s * .09, .04, .04); } }
  else for (const s of [-1, 1]) {
    const sit = o.pose === 'sit';
    if (sit) { body.cyl(.085, .075, .44, pants, s * .1, .84, .2, { rx: 1.5, seg: 9 }); body.cyl(.07, .055, .44, pants, s * .1, .6, .42, { seg: 9 }); body.box(.1, .08, .25, shoe, s * .1, .37, .47); }
    else { body.cyl(.092, .07, .44, pants, s * .1, .7, 0, { seg: 9 }); body.cyl(.07, .055, .44, pants, s * .1, .3, 0, { seg: 9 }); body.box(.105, .085, .26, shoe, s * .1, .045, .045); }
  }
  body.sph(.175, pants, 0, .9, 0, { sy: .75, sz: .8 }).cyl(.2, .165, .4, top, 0, 1.14, 0, { seg: 14, sz: 1 }).sph(.205, top, 0, 1.32, 0, { sy: .55, sz: .72 }).cyl(.05, .055, .1, skin, 0, 1.43, 0, { seg: 8 });
  if (o.vest) body.cyl(.212, .2, .36, o.vest, 0, 1.16, 0, { seg: 14, open: 1 }).box(.05, .37, .01, '#e9edc9', -.09, 1.16, .2).box(.05, .37, .01, '#e9edc9', .09, 1.16, .2);
  if (o.apron) body.box(.28, .5, .02, o.apron, 0, 1.02, .19);
  if (o.bag) body.box(.3, .4, .16, o.bag, 0, 1.18, -.24).box(.22, .16, .06, o.bag, 0, 1.08, -.34);
  if (o.tie) body.ext([[-.02, 0], [.02, 0], [.035, -.24], [0, -.29], [-.035, -.24]], .01, o.tie, 0, 1.38, .19);
  const B = body.build(); g.add(B);
  const hd = new Batch();
  hd.sph(.118, skin, 0, .12, 0, { sy: 1.18, sz: 1.02 }).sph(.022, skin, 0, .11, .12, { sy: 1.2 });
  for (const s of [-1, 1]) hd.sph(.018, '#fff', s * .043, .14, .103, { seg: 8 }).sph(.011, '#1a1412', s * .043, .14, .117, { seg: 6 }).box(.04, .008, .01, hairC, s * .043, .172, .108).sph(.022, skin, s * .118, .12, 0, { sy: 1.3, seg: 6 });
  hd.box(.05, .009, .01, '#9a4b41', 0, .055, .108);
  if (o.hair !== 'none') { hd.sph(.127, hairC, 0, .155, -.022, { sy: 1.02 }); if (o.hair === 'long') hd.cyl(.115, .1, .24, hairC, 0, .03, -.05, { seg: 10 }); if (o.hair === 'bun') hd.sph(.055, hairC, 0, .24, -.11); }
  const hc = o.hatC || '#24364a';
  if (o.hat === 'cap') hd.cyl(.128, .134, .09, hc, 0, .24, -.005).cyl(.145, .13, .03, hc, 0, .295, 0).box(.18, .012, .1, '#111', 0, .2, .145).box(.05, .035, .01, '#e8c14c', 0, .25, .13);
  if (o.hat === 'straw') hd.cone(.27, .15, hc, 0, .29, 0, { seg: 18 });
  if (o.hat === 'bucket') hd.cyl(.115, .135, .11, hc, 0, .25, 0).cyl(.135, .21, .05, hc, 0, .19, 0);
  if (o.hat === 'helm') hd.sph(.145, hc, 0, .19, 0, { sy: .85 }).cyl(.16, .17, .015, hc, 0, .175, .015);
  if (o.glasses) hd.tor(.03, .004, '#222', -.043, .14, .12).tor(.03, .004, '#222', .043, .14, .12);
  const head = hd.build(); head.position.y = 1.45; g.add(head);
  const arm = s => { const a = new Batch(); a.cyl(.052, .045, .27, o.sleeve === 'short' ? top : top, 0, -.13, 0, { seg: 8 }).cyl(.042, .034, .26, o.sleeve === 'short' ? skin : top, 0, -.38, .012, { seg: 8, rx: -.08 }).sph(.043, skin, 0, -.53, .03, { sy: 1.25, seg: 8 }); if (s > 0 && o.item) o.item(a); const m = a.build(); m.position.set(s * .235, 1.37, 0); m.rotation.z = s * .09; g.add(m); return m; };
  const L = arm(-1), R = arm(1), ph = Math.random() * 9, pose = o.pose || 'idle'; g.scale.setScalar(H / 1.72);
  const api = { g, head, L, R, wave: 0, look: null, baseY: 0 };
  api.tick = t => {
    const k = t + ph; B.scale.y = 1 + Math.sin(k * 1.7) * .004; head.rotation.y = Math.sin(k * .37) * .35 + (o.headY || 0); head.rotation.x = (o.headX || 0) + Math.sin(k * .5) * .05;
    let lx = Math.sin(k * .9) * .04, rx = -lx, rz = .09;
    if (pose === 'scope') { lx = -1.15; rx = -1.3; head.rotation.set(.12, 0, 0); }
    if (pose === 'hold') { lx = -.95; rx = -.95 + Math.sin(k * 1.3) * .04; }
    if (pose === 'shovel') { const q = Math.sin(k * 1.9); lx = -.75 - q * .3; rx = -.6 - q * .4; g.rotation.y = (o.ry || 0) + q * .4; }
    if (pose === 'lever') { lx = -1.1 + Math.sin(k * .7) * .16; rx = -1.0 + Math.sin(k * .7) * .16; }
    if (pose === 'point') { rx = -1.5 + Math.sin(k) * .04; }
    if (pose === 'camera') { lx = rx = -1.45; }
    if (pose === 'sit') { lx = rx = -.6; }
    if (api.wave > 0) { api.wave -= .016; rx = -2.7; rz = .25 + Math.sin(t * 11) * .3; }
    if (api.walk) { lx = Math.sin(t * 6) * .5; rx = -lx; }
    L.rotation.x = lx; R.rotation.x = rx; R.rotation.z = rz;
  };
  return api;
}
