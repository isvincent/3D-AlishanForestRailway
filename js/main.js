// 進入點：建立舞台、五個場景分區、導覽與介面
import { Stage } from './core/stage.js';
import { Tour } from './core/tour.js';
import { UI, $, h } from './core/ui.js';
import { interp } from './core/kit.js';
import { buildMountain, ENV, STN, FZ } from './mountain.js';
import { buildShed } from './shed.js';
import { buildLab } from './lab.js';
import { buildSwitch } from './switchback.js';
import { buildStation } from './station.js';
import { Audio } from './audio.js';
import { Drive } from './drive.js';
import { CHAPTERS, QUIZ, SOURCES } from './content.js';
const Q = new URLSearchParams(location.search), app = window.__ali = { errs: [] };
addEventListener('error', e => app.errs.push(e.message)); addEventListener('unhandledrejection', e => app.errs.push(String(e.reason)));
window.__say = t => t.replace(/‰/g, '千分之').replace(/Shay/g, 'Shay ').replace(/Lima/g, 'Lima ');
await Promise.race([document.fonts.load('700 20px "Site Sans"', '阿里山'), new Promise(r => setTimeout(r, 4000))]).catch(() => { });
const stage = app.stage = new Stage($('#gl')); stage.app = app;
const IN = { top: '#5d7f92', hor: '#c8d3d2', bot: '#5e6a5a', sun: [.35, .85, .75], sunC: '#fff0d8', sunI: 2.5, hs: '#e8ecea', hg: '#8b7a63', hi: 2.1, fr: [60, 200], exp: 1 };
const zone = (n, title, fn, o) => stage.addZone(n, { title, ...o, async build(G) { await new Promise(r => setTimeout(r, 30)); this.api = await fn(G, stage); this.update = this.api.update; } });
zone('mountain', '全線地形', buildMountain, { min: 4, max: 430, near: .5, far: 1500, shadow: 85, env: ENV.day, home: { p: [-72, 172, 272], t: [24, 44, 0] }, k: 1.4 });
zone('shed', '機車庫', buildShed, { min: 1.2, max: 17, near: .05, far: 120, shadow: 12, env: IN, home: { p: [7.2, 3.1, 7.6], t: [.4, 1.6, 0] }, floor: .15, k: 1.5 });
zone('lab', '爬坡實驗室', buildLab, { min: 1.2, max: 30, near: .05, far: 140, shadow: 16, env: IN, home: { p: [-3, 6.5, 19], t: [-2, 1.4, -2] }, floor: .15, k: 1.55 });
zone('switch', '第一分道', buildSwitch, { min: 1.5, max: 70, near: .1, far: 320, shadow: 34, env: { ...ENV.mist, fr: [22, 125], sunI: 2.4, hi: 1.9 }, home: { p: [8, 13, 36], t: [10, 1.5, -1] }, floor: .5, k: 1.35 });
zone('station', '奮起湖車站', buildStation, { min: 1.5, max: 60, near: .1, far: 320, shadow: 28, env: { ...ENV.day, hor: '#d6e0dd', fog: '#ccd8d3', fr: [34, 170], sun: [.35, .8, .7], hi: 1.7 }, home: { p: [14, 6.4, 13], t: [-1, 1.8, -4] }, floor: .5, k: 1.4 });
app.audio = new Audio(app); app.drive = new Drive(app);
app.act = (st, ch) => { const a = stage.zone.api; if (ch.id !== 'drive') app.drive.stop(); a.reset?.(); app.ui.mountPanel(); };
app.tour = new Tour(app, CHAPTERS);
// 底部海拔縱斷面
const route = $('#route'), X = i => (i + .5) / CHAPTERS.length, Y = u => 82 - interp(STN, u * 72.7) / 2274 * 62; { let d = '', W = 1000; for (let i = 0; i <= 100; i++) d += `${i ? 'L' : 'M'}${i * 10} ${Y(i / 100).toFixed(1)}`; route.innerHTML = `<svg viewBox="0 0 ${W} 92" preserveAspectRatio="none" aria-hidden="true"><path class="hill" d="${d}L1000 92L0 92Z"/><path class="ln" d="${d}"/><path class="dn" d="${d}" pathLength="1" stroke-dasharray="0 2"/></svg>`; }
const dots = CHAPTERS.map((c, i) => h('button', { style: `left:${X(i) * 100}%;top:${Y(X(i)) / .92}%`, 'aria-label': `第 ${i + 1} 站 ${c.title}`, onclick: () => app.tour.go(i) }, h('span', {}, c.title))); route.append(...dots);
const seg = []; { let L = 0, w = 1000, p = [0, Y(0)]; seg.push(0); for (let i = 1; i <= 200; i++) { const q = [i * 5, Y(i / 200)]; L += Math.hypot(q[0] - p[0], q[1] - p[1]); seg.push(L); p = q; } }
app.ui = new UI(app, { quiz: QUIZ, praise: ['全對！你可以去應徵司機員了。', '很好，大部分的爬坡原理你都懂了。', '再看一次獨立山和 Shay 的導覽，會更清楚。'], onShow(c, s) { dots.forEach((b, i) => { b.setAttribute('aria-current', i === c); b.classList.toggle('pa', i < c); }); const k = seg[Math.round(X(c) * 200)] / seg.at(-1); $('#route .dn').setAttribute('stroke-dasharray', `${k} 2`); } });
app.ui.finish = () => { app.ui.quiz(); app.ui.open('#quiz'); };
$('#src').innerHTML = SOURCES.map(s => `<li>${s}</li>`).join('');
stage.onZone = z => { $('#hud').classList.toggle('off', z.name !== 'mountain'); app.audio.zone(z.name); };
let ht = 0; stage.ticks.add((dt, t) => { app.drive.tick(dt); if (t - ht < .15) return; ht = t; const z = stage.zone; z.live?.(); if (z.name === 'mountain') { const i = z.api.info; $('#hE').textContent = Math.round(i.e).toLocaleString() + ' m'; $('#hG').textContent = i.g.toFixed(0) + '‰'; $('#hK').textContent = i.km.toFixed(1) + ' km'; $('#hF').textContent = FZ(i.e); $('#hP').textContent = z.api.dir < 0 ? '下山抵擋' : i.push ? '在後推進' : '在前牽引'; } });
// 啟動
const hash = location.hash.match(/^#(\d+)-(\d+)$/); await stage.setZone('mountain'); const boot = $('#boot'), begin = async auto => { boot.classList.add('off'); setTimeout(() => boot.remove(), 800); if (auto) { app.audio.toggle(true).then(v => app.ui.tog('sound', v)); } const c = hash ? Math.min(+hash[1], CHAPTERS.length) - 1 : 0; app.tour.auto = auto; app.ui.play(auto); app.tour.go(c, hash ? Math.min(+hash[2], CHAPTERS[c].steps.length) - 1 : 0); };
for (const [id, a, t] of [['#goA', true, '開始語音導覽'], ['#goM', false, '自己探索']]) { const b = $(id); b.disabled = false; b.textContent = t; b.onclick = () => begin(a); }
if (Q.has('skip')) { app.tour.voice = false; begin(false); }
app.ready = 1;
if ('serviceWorker' in navigator && !Q.has('nosw') && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { });
