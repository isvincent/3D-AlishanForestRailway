// 介面：導覽卡片、章節目錄、控制列、對話泡泡、測驗與說明
import { gsap } from '../../vendor/gsap.js';
export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, a = {}, ...k) { const e = document.createElement(tag); for (const i in a) i.startsWith('on') ? e.addEventListener(i.slice(2), a[i]) : i === 'html' ? e.innerHTML = a[i] : a[i] != null && a[i] !== false && e.setAttribute(i, a[i]); e.append(...k.flat().filter(x => x != null)); return e; }
/** 介面元件：滑桿、按鈕組、開關 */
export const C = {
  slider(name, min, max, step, val, fmt, cb) { const o = h('output', {}, fmt(val)), i = h('input', { type: 'range', min, max, step, value: val, 'aria-label': name }); i.addEventListener('input', () => { o.textContent = fmt(+i.value); cb(+i.value); }); const e = h('label', { class: 'ctl slide' }, h('span', {}, name), o, i); e.set = v => { i.value = v; o.textContent = fmt(v); }; return e; },
  seg(name, opts, val, cb) { const bs = opts.map(([k, t]) => h('button', { type: 'button', 'aria-pressed': k === val, onclick: () => { e.set(k); cb(k); } }, t)); const e = h('div', { class: 'ctl seg', role: 'group', 'aria-label': name }, h('span', {}, name), h('div', {}, bs)); e.set = v => bs.forEach((b, i) => b.setAttribute('aria-pressed', opts[i][0] === v)); return e; },
  btn(t, cb, main) { return h('button', { type: 'button', class: 'ctl act' + (main ? ' main' : ''), onclick: cb }, t); },
  read(rows) { const m = {}, e = h('dl', { class: 'ctl read' }, rows.map(([k, n]) => h('div', {}, h('dt', {}, n), m[k] = h('dd', {}, '—')))); e.set = o => { for (const k in o) if (m[k].textContent !== String(o[k])) m[k].textContent = o[k]; }; return e; },
  note(t) { const e = h('p', { class: 'ctl note', 'aria-live': 'polite' }, t); e.set = v => { if (e.textContent !== v) e.textContent = v; }; return e; },
};
export class UI {
  constructor(app, o) {
    this.app = app; this.o = o; const S = app.stage; this.card = $('#card'); this.bub = $('#bubble');
    S.onFade = (on, t) => new Promise(r => { const f = $('#fade'); if (on) { $('#fadeT').textContent = t || ''; f.classList.add('on'); } else f.classList.remove('on'); setTimeout(r, on ? 380 : 0); });
    S.onPick = p => this.picked(p); S.onHover = (p, e) => { const t = $('#tip'); if (p && !this.bub.classList.contains('on')) { t.textContent = p.i.name; t.style.transform = `translate(${e.clientX + 14}px,${e.clientY + 14}px)`; t.classList.add('on'); } else t.classList.remove('on'); };
    S.ticks.add(() => this.trackBubble());
    const act = { prev: () => app.tour.prev(), next: () => app.tour.next(), play: () => app.tour.toggle(), home: () => { S.home(); this.toast('回到全景'); }, menu: () => this.open('#menu'), quiz: () => { this.quiz(); this.open('#quiz'); }, help: () => this.open('#help'),
      voice: () => { const v = !app.tour.voice; app.tour.setVoice(v); this.tog('voice', v); this.toast(v ? '語音導覽開啟' : '語音導覽關閉'); }, sound: async () => { const v = await app.audio.toggle(); this.tog('sound', v); this.toast(v ? '環境音效開啟' : '環境音效關閉'); }, fold: () => this.fold(), full: () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { }); }, ...o.actions };
    document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && act[b.dataset.a]) act[b.dataset.a](); const x = e.target.closest('dialog'); if (x && (e.target === x || e.target.closest('.x'))) x.close(); });
    addEventListener('keydown', e => { if (/INPUT|SELECT/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; const k = { ArrowRight: 'next', ArrowLeft: 'prev', h: 'home', H: 'home', m: 'menu', v: 'voice' }[e.key]; if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); act.play(); } else if (k) act[k](); });
    this.menu(); addEventListener('resize', () => this.inset()); $('#rate')?.addEventListener('input', e => { app.tour.rate = +e.target.value; $('#rateO').textContent = (+e.target.value).toFixed(1) + ' 倍'; }); $('#rateO') && (app.tour.rate = 1);
  }
  tog(k, v) { document.querySelectorAll(`[data-a="${k}"]`).forEach(b => b.setAttribute('aria-pressed', v)); }
  open(s) { const d = $(s); if (!d.open) d.showModal(); }
  inset() { const sm = innerWidth <= 820, f = document.body.classList.contains('folded'), c = this.card.getBoundingClientRect(); sm ? this.app.stage.setInset(0, f ? 90 : c.height + 90, 54) : this.app.stage.setInset(f ? 0 : c.width + 24, 90, 40); }
  fold(v) { document.body.classList.toggle('folded', v); $('#foldB').setAttribute('aria-expanded', !document.body.classList.contains('folded')); this.inset(); }
  menu() { const l = $('#menuList'); l.append(...this.app.tour.ch.map((c, i) => h('li', {}, h('button', { onclick: () => { $('#menu').close(); this.app.tour.go(i); } }, h('b', {}, String(i + 1).padStart(2, '0')), h('span', {}, h('strong', {}, c.title), h('small', {}, c.sub || '')))))); }
  show(ch, st, chg) {
    const T = this.app.tour, i = T.c; $('#kick').textContent = `第 ${i + 1} 站，共 ${T.ch.length} 站`; $('#title').textContent = ch.title; $('#head').textContent = st.h || '';
    $('#say').replaceChildren(...T.parts(st.say).map(t => h('span', {}, t))); $('#facts').replaceChildren(...(st.facts || []).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))));
    $('#dots').replaceChildren(...ch.steps.map((_, k) => h('button', { type: 'button', 'aria-label': `第 ${k + 1} 段`, 'aria-current': k === T.s ? 'step' : null, onclick: () => T.go(i, k) })));
    if (chg || st.panel) { const c = $('#ctls'); c.replaceChildren(); this.live = null; const p = st.panel || ch.panel; if (p) this.pend = () => { this.live = p(c, this.app, this.app.stage.zone.api, C) || null; this.inset(); }; else this.pend = null; }
    $('#body').scrollTop = 0; this.bubble(null); this.o.onShow?.(T.c, T.s, ch); history.replaceState(null, '', `#${i + 1}-${T.s + 1}`); this.inset(); clearTimeout(this.ti); this.ti = setTimeout(() => this.inset(), 60);
    document.querySelectorAll('#menuList button').forEach((b, k) => b.setAttribute('aria-current', k === i));
    if (this.live && !chg) this.live.step?.(T.s);
  }
  mountPanel() { const p = this.pend; this.pend = null; p?.(); }
  mark(k) { document.querySelectorAll('#say span').forEach((s, i) => { s.classList.toggle('on', i === k); if (i === k) { const b = $('#body'), y = s.offsetTop - b.offsetTop; if (y + s.offsetHeight > b.scrollTop + b.clientHeight || y < b.scrollTop) b.scrollTo({ top: Math.max(0, y - 40), behavior: 'smooth' }); } }); }
  play(v) { document.body.classList.toggle('auto', v); $('#playT').textContent = v ? '暫停' : '自動導覽'; $('#playB').setAttribute('aria-pressed', v); }
  toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => e.classList.remove('on'), 1800); }
  picked(p) { if (!p) return this.bubble(null); $('#tip').classList.remove('on'); this.app.audio?.sfx?.('tick'); p.i.go?.(this.app, p); if (p.i.text) { const t = Array.isArray(p.i.text) ? p.i.text[p.i.n = ((p.i.n ?? -1) + 1) % p.i.text.length] : p.i.text; this.bubble({ name: p.i.name, text: t, o: p.o, y: p.i.y, p: p.p }); if (this.app.tour.voice && !this.app.tour.auto && this.app.tour.v) { this.app.tour.stop(); const u = new SpeechSynthesisUtterance((window.__say || (x => x))(t)); u.voice = this.app.tour.v; u.lang = u.voice.lang; u.rate = this.app.tour.rate; if (p.i.pitch) u.pitch = p.i.pitch; this.app.tour.syn.speak(u); } } }
  bubble(b) { this.bb = b; const e = this.bub; if (!b) return e.classList.remove('on'); $('#bubN').textContent = b.name; $('#bubT').textContent = b.text; e.classList.add('on'); this.trackBubble(); }
  trackBubble() { const b = this.bb; if (!b) return; const v = b.p.clone(); if (b.y != null) { b.o.getWorldPosition(v); v.y += b.y; } const s = this.app.stage.project(v), e = this.bub, w = e.offsetWidth, H = e.offsetHeight; const x = Math.max(10, Math.min(innerWidth - w - 10, s.x - w / 2)), y = Math.max(62, Math.min(innerHeight - H - 100, s.y - H - 16)); e.style.transform = `translate(${x}px,${y}px)`; }
  quiz() {
    const qs = [...this.o.quiz].sort(() => Math.random() - .5).slice(0, 10), box = $('#quizB'); let i = 0, ok = 0;
    const draw = () => { if (i >= qs.length) { box.replaceChildren(h('p', { class: 'score' }, `答對 ${ok} 題，共 ${qs.length} 題`), h('p', {}, ok === qs.length ? this.o.praise[0] : ok >= 6 ? this.o.praise[1] : this.o.praise[2]), h('button', { class: 'ctl act main', onclick: () => this.quiz() }, '再測一次')); return; }
      const q = qs[i], opts = q.a.map((t, k) => [t, k === 0]).sort(() => Math.random() - .5), ex = h('div', { class: 'ex', 'aria-live': 'polite' }); const bs = opts.map(([t, r]) => h('button', { class: 'opt', onclick: e => { bs.forEach((b, k) => { b.disabled = true; if (opts[k][1]) b.classList.add('ok'); }); if (r) ok++; else e.currentTarget.classList.add('no'); this.app.audio?.sfx?.(r ? 'good' : 'bad'); ex.append(h('p', {}, (r ? '答對了。' : '再想想。') + q.e), h('button', { class: 'ctl act main', onclick: () => { i++; draw(); } }, i + 1 < qs.length ? '下一題' : '看成績')); } }, t)); box.replaceChildren(h('p', { class: 'qn' }, `第 ${i + 1} 題，共 ${qs.length} 題`), h('h3', {}, q.q), h('div', { class: 'opts' }, bs), ex); }; draw();
  }
}
