// 聲音：以 Tone.js 即時合成風聲、鳥鳴、列車與汽笛，不需要任何音檔
let T = null;
const load = () => T ? Promise.resolve() : new Promise((r, j) => { const s = document.createElement('script'); s.src = 'vendor/tone.js'; s.onload = () => { T = window.Tone; r(); }; s.onerror = j; document.head.append(s); });
export class Audio {
  constructor(app) { this.app = app; this.on = false; }
  async toggle(v = !this.on) {
    if (v) { try { await load(); await T.start(); if (!this.m) this.make(); } catch { return this.on = false; } this.on = true; this.m.gain.rampTo(.8, .6); this.zone(this.app.stage.zone?.name); } else { this.on = false; this.m?.gain.rampTo(0, .4); } return this.on;
  }
  make() {
    const m = this.m = new T.Gain(0).toDestination(), rv = this.rv = new T.Reverb({ decay: 3.4, wet: .35 }).connect(m), d = this.d = new T.Gain(1).connect(rv);
    this.wind = new T.Noise('pink').start(); this.wf = new T.AutoFilter({ frequency: .09, baseFrequency: 180, octaves: 2.2 }).start(); this.wg = new T.Gain(.0).connect(d); this.wind.chain(this.wf, this.wg);
    this.bird = new T.FMSynth({ harmonicity: 2.2, modulationIndex: 2, envelope: { attack: .01, decay: .09, sustain: 0, release: .08 }, volume: -27 }).connect(d);
    this.ch = new T.NoiseSynth({ noise: { type: 'brown' }, envelope: { attack: .004, decay: .11, sustain: 0 }, volume: -13 }); this.cf = new T.Filter(620, 'bandpass').connect(d); this.ch.connect(this.cf);
    this.clk = new T.MembraneSynth({ pitchDecay: .01, octaves: 2, envelope: { attack: .001, decay: .09, sustain: 0 }, volume: -23 }).connect(d); this.met = new T.MetalSynth({ envelope: { attack: .001, decay: .3, release: .1 }, harmonicity: 3.1, modulationIndex: 18, resonance: 2400, octaves: 1.2, volume: -26 }).connect(d);
    this.wh = new T.PolySynth(T.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: .09, decay: .1, sustain: .8, release: .5 }, volume: -17 }).connect(d); this.ui = new T.Synth({ oscillator: { type: 'sine' }, envelope: { attack: .003, decay: .12, sustain: 0, release: .1 }, volume: -20 }).connect(m);
    this.pad = new T.PolySynth(T.Synth, { oscillator: { type: 'sine' }, envelope: { attack: 1.2, decay: 1, sustain: .5, release: 3 }, volume: -28 }).connect(rv); this.next = { b: 0, c: 0, k: 0, p: 0 }; this.app.stage.ticks.add((dt, t) => this.tick(t));
  }
  zone(n) { this.z = n; if (!this.m) return; this.wg.gain.rampTo({ mountain: .22, switch: .16, station: .08, shed: .05, lab: .03 }[n] || .05, 1); }
  tick(t) {
    if (!this.on || document.hidden) return; const n = this.next, z = this.z, api = this.app.stage.zone?.api;
    if (t > n.b && (z === 'mountain' || z === 'switch' || z === 'station')) { n.b = t + 1.6 + Math.random() * 5; const f = 1900 + Math.random() * 1500; let at = T.now(); for (let i = 0; i < 2 + Math.random() * 4; i++) { at += .09 + Math.random() * .08; this.bird.triggerAttackRelease(f * (1 + (Math.random() - .5) * .3), .06, at); } }
    if (z === 'shed' && api) { const r = Math.min(9, api.beat || 0); if (r > .3 && t > n.c) { n.c = t + 1 / r; this.ch.triggerAttackRelease(.09); } }
    if (z === 'mountain' && api && api.run && api.hold <= 0 && t > n.k) { n.k = t + .62 / Math.max(.4, api.speed); const at = T.now(); this.clk.triggerAttackRelease('C2', .05, at + .01); this.clk.triggerAttackRelease('A1', .05, at + .12); }
    if (z === 'switch' && api?.run && (api.st.ph === 0 || api.st.ph === 2) && t > n.k) { n.k = t + .8; const at = T.now(); this.clk.triggerAttackRelease('D2', .05, at + .01); this.clk.triggerAttackRelease('B1', .05, at + .13); }
    if (t > n.p) { n.p = t + 7; const c = [['D3', 'A3', 'E4'], ['G3', 'D4', 'B4'], ['B2', 'F#3', 'D4'], ['A2', 'E3', 'C#4']]; this.pi = ((this.pi ?? -1) + 1) % 4; this.pad.triggerAttackRelease(c[this.pi], 5); }
  }
  duck(v) { this.d?.gain.rampTo(v ? .35 : 1, .4); }
  sfx(k) { if (!this.on) return; const n = T.now(); try { if (k === 'tick') this.ui.triggerAttackRelease('A5', .05, n); if (k === 'good') ['E5', 'A5', 'C#6'].forEach((q, i) => this.ui.triggerAttackRelease(q, .1, n + i * .1)); if (k === 'bad') this.ui.triggerAttackRelease('E4', .2, n); if (k === 'clank') { this.met.triggerAttackRelease(120, .2, n); this.met.triggerAttackRelease(180, .2, n + .3); } if (k === 'whistle') { this.wh.triggerAttackRelease(['F4', 'A4', 'C5', 'E5'], 1.1, n); this.wh.triggerAttackRelease(['F4', 'A4', 'C5', 'E5'], .4, n + 1.4); } } catch { } }
}
