// 導覽：章節與段落、語音朗讀、自動與手動播放
export class Tour {
  constructor(app, chapters) { Object.assign(this, { app, ch: chapters, c: 0, s: 0, auto: false, voice: true, rate: 1, tok: 0 }); this.vs = []; const syn = this.syn = window.speechSynthesis; if (syn) { const f = () => { this.vs = syn.getVoices().filter(v => /zh|cmn/i.test(v.lang)); this.v = this.vs.find(v => /zh.?TW|Hant/i.test(v.lang) && /natural|online|google/i.test(v.name)) || this.vs.find(v => /zh.?TW|Hant/i.test(v.lang)) || this.vs[0]; }; f(); syn.addEventListener?.('voiceschanged', f); } }
  get step() { return this.ch[this.c].steps[this.s]; }
  get total() { return this.ch.reduce((a, c) => a + c.steps.length, 0); }
  get index() { let n = this.s; for (let i = 0; i < this.c; i++) n += this.ch[i].steps.length; return n; }
  async go(c, s = 0) {
    this.stop(); const tok = ++this.tok, chg = c !== this.c || !this.started; this.started = true; this.c = c; this.s = s; const st = this.step, stage = this.app.stage;
    const ch = this.ch[c]; this.app.ui.show(ch, st, chg);
    const zone = st.zone || ch.zone; const sw = await stage.setZone(zone); if (tok !== this.tok) return;
    if (st.cam) stage.fly({ p: st.cam, t: st.tgt, k: st.k }, sw ? .01 : st.dur || 2.4);
    this.app.act?.(st, ch); st.act?.(this.app, stage.zone.api); await new Promise(r => setTimeout(r, sw ? 500 : 900)); if (tok !== this.tok) return; this.speak(tok);
  }
  parts(t) { const a = t.match(/[^。！？]+[。！？]?/g) || [t]; return a; }
  speak(tok) {
    const say = this.step.say, ps = this.parts(say); let i = 0;
    const next = () => { if (tok !== this.tok) return; clearTimeout(this.tm); if (i >= ps.length) { this.app.ui.mark(-1); this.app.audio?.duck(false); this.done = true; if (this.auto) this.tm = setTimeout(() => tok === this.tok && this.next(true), this.step.hold || 900); return; }
      const p = ps[i], k = i++; this.app.ui.mark(k); const est = p.length * 235 / this.rate + 700;
      if (this.voice && this.syn && this.v) { const u = new SpeechSynthesisUtterance((window.__say || (x => x))(p)); u.voice = this.v; u.lang = this.v.lang; u.rate = this.rate; let d = false; const f = () => { if (d) return; d = true; next(); }; u.onend = f; u.onerror = e => { if (e.error === 'canceled' || e.error === 'interrupted') return; setTimeout(f, est * .8); }; this.u = u; this.app.audio?.duck(true); this.syn.speak(u); this.tm = setTimeout(() => { if (!d) { this.syn.cancel(); f(); } }, est * 2.4 + 3000); }
      else if (this.auto) this.tm = setTimeout(next, est); else { this.app.ui.mark(-1); this.done = true; } };
    this.done = false; if (!this.auto && !this.voice) { this.done = true; return; } next();
  }
  stop() { this.tok++; clearTimeout(this.tm); this.syn?.cancel(); this.app.audio?.duck(false); this.app.ui.mark(-1); }
  next(fromAuto) { const n = this.ch[this.c]; if (this.s + 1 < n.steps.length) this.go(this.c, this.s + 1); else if (this.c + 1 < this.ch.length) this.go(this.c + 1, 0); else { this.auto = false; this.stop(); this.app.ui.play(false); if (fromAuto) this.app.ui.finish?.(); } }
  prev() { if (this.s > 0) this.go(this.c, this.s - 1); else if (this.c > 0) this.go(this.c - 1, this.ch[this.c - 1].steps.length - 1); }
  toggle(v = !this.auto) { this.auto = v; this.app.ui.play(v); if (v) { if (this.done && this.voice) this.next(true); else this.go(this.c, this.s); } else this.stop(); }
  setVoice(v) { this.voice = v; if (this.started) { this.stop(); const t = ++this.tok; this.speak(t); } }
}
