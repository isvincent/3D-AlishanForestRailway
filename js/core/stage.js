// 舞台：渲染器、天空、光源、鏡頭、分區載入、點選與畫質自動調整
import * as T from '../../vendor/three.js';
import { gsap } from '../../vendor/gsap.js';
import { clamp } from './kit.js';
const Q = new URLSearchParams(location.search);
export class Stage {
  constructor(canvas) {
    this.canvas = canvas; this.zones = {}; this.zone = null; this.picks = []; this.inset = { l: 0, b: 0, t: 0 }; this.ticks = new Set(); this.time = 0;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') });
    r.toneMapping = T.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
    this.small = matchMedia('(max-width:820px)').matches; this.maxDpr = Math.min(devicePixelRatio || 1, this.small ? 1.6 : 1.75); this.dpr = Math.min(this.maxDpr, Q.has('q') ? +Q.get('q') : 1.25); this.fixQ = Q.has('q'); r.setPixelRatio(this.dpr);
    this.scene = new T.Scene(); this.scene.fog = new T.Fog('#ccd', 50, 500);
    this.cam = new T.PerspectiveCamera(42, 1, .1, 1600); this.cam.position.set(0, 60, 160);
    const c = this.ctl = new T.OrbitControls(this.cam, canvas); c.enableDamping = true; c.dampingFactor = .08; c.maxPolarAngle = 1.54; c.zoomToCursor = false; c.enablePan = true; c.screenSpacePanning = true; c.rotateSpeed = .65;
    c.touches = { ONE: T.TOUCH.ROTATE, TWO: T.TOUCH.DOLLY_PAN };
    c.addEventListener('start', () => { this.tl?.kill(); this.tl = null; this.onUser?.(); });
    this.sun = new T.DirectionalLight('#fff', 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .04;
    this.hemi = new T.HemisphereLight('#cfe', '#443', 1); this.scene.add(this.sun, this.sun.target, this.hemi);
    this.sky = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { a: { value: new T.Color() }, b: { value: new T.Color() }, c: { value: new T.Color() }, s: { value: new T.Vector3(0, 1, 0) }, sc: { value: new T.Color() }, st: { value: 0 } },
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d;uniform vec3 a,b,c,s,sc;uniform float st;float h(vec3 p){return fract(sin(dot(floor(p),vec3(12.9,78.2,37.7)))*43758.5);}
      void main(){vec3 n=normalize(d);float y=n.y;vec3 k=mix(b,a,pow(clamp(y,0.,1.),.55));k=mix(k,c,smoothstep(0.,-.25,y));float q=max(dot(n,normalize(s)),0.);k+=sc*(pow(q,900.)*3.+pow(q,60.)*.35+pow(q,7.)*.18);
      if(st>0.&&y>0.)k+=st*step(.9985,h(n*260.))*vec3(.9);gl_FragColor=vec4(k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
    // 供金屬反射使用的簡易環境
    const es = new T.Scene(), eb = new T.Mesh(new T.SphereGeometry(10, 16, 12), new T.ShaderMaterial({ side: 1, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);vec3 k=mix(vec3(.25,.24,.22),vec3(.75,.85,.95),smoothstep(-.1,.25,n.y));k+=vec3(2.)*smoothstep(.9,.97,dot(n,normalize(vec3(.5,.7,.4))));gl_FragColor=vec4(k,1.);}' })); es.add(eb);
    const pm = new T.PMREMGenerator(r); this.scene.environment = pm.fromScene(es, .03).texture; this.scene.environmentIntensity = .4;
    this.ray = new T.Raycaster(); this.ptr = new T.Vector2(); this.bindPick();
    addEventListener('resize', () => this.resize()); this.resize(); this.fps = 60; this.acc = 0; this.fr = 0; this.last = performance.now();
    r.setAnimationLoop(() => this.frame());
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.small = w <= 820; this.applyInset(); }
  /** 讓主體避開介面面板 */
  setInset(l, b, t = 0) { const i = this.inset; gsap.to(i, { l, b, t, duration: .6, onUpdate: () => this.applyInset() }); }
  applyInset() { const w = innerWidth, h = innerHeight, i = this.inset; this.cam.setViewOffset(w, h, -i.l / 2, (i.b - i.t) / 2, w, h); this.cam.updateProjectionMatrix(); }
  addZone(name, def) { this.zones[name] = { name, ...def }; }
  setZone(name) { return this.zq = (this.zq || Promise.resolve()).then(() => this.swap(name)); }
  async swap(name) {
    if (this.zone?.name === name) return false; const z = this.zones[name];
    await this.onFade?.(true, z.title); if (this.zone) { this.zone.group.visible = false; this.zone.leave?.(); }
    if (!z.group) { z.group = new T.Group(); this.scene.add(z.group); await z.build(z.group, this); if (z.nob !== 1) z.group.updateMatrixWorld(true); }
    z.group.visible = true; this.zone = z; const s = z.shadow || 30; Object.assign(this.sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: s * 8 }); this.sun.shadow.camera.updateProjectionMatrix(); this.sun.shadow.normalBias = s / 900;
    this.ctl.minDistance = z.min || 2; this.ctl.maxDistance = z.max || 60; this.cam.near = z.near || .1; this.cam.far = z.far || 600; this.applyInset(); this.env(z.env, 0); z.enter?.(); this.kill(); const h = this.view(z.home); this.cam.position.copy(h.p); this.ctl.target.copy(h.t); this.ctl.update();
    this.onZone?.(z); this.r.shadowMap.needsUpdate = true; await new Promise(f => setTimeout(f, 60)); this.onFade?.(false); return true;
  }
  /** 天色與光線，可平滑過渡 */
  env(e, dur = 2) {
    if (!e) return; const u = this.sky.material.uniforms, c = v => new T.Color(v), tw = (t, v) => { const k = c(v); dur ? gsap.to(t, { r: k.r, g: k.g, b: k.b, duration: dur, overwrite: 'auto' }) : t.copy(k); }, n = (o, v) => dur ? gsap.to(o, { ...v, duration: dur, overwrite: 'auto' }) : Object.assign(o, v);
    tw(u.a.value, e.top); tw(u.b.value, e.hor); tw(u.c.value, e.bot || e.hor); tw(u.sc.value, e.glow || e.sunC || '#fff'); n(u.st, { value: e.stars || 0 }); tw(this.scene.fog.color, e.fog || e.hor); n(this.scene.fog, { near: e.fr[0], far: e.fr[1] });
    this.sd ||= new T.Vector3(...e.sun); const [x, y, z] = e.sun; n(this.sd, { x, y, z }); tw(this.sun.color, e.sunC || '#fff'); n(this.sun, { intensity: e.sunI ?? 3 }); tw(this.hemi.color, e.hs || e.hor); tw(this.hemi.groundColor, e.hg || '#665d4d'); n(this.hemi, { intensity: e.hi ?? 1.2 }); n(this.r, { toneMappingExposure: e.exp || 1 });
  }
  view(v) {
    const t = new T.Vector3(...v.t), p = new T.Vector3(...v.p), a = innerWidth / innerHeight, k = a < 1 ? (v.k || this.zone?.k || 1.45) : a < 1.45 ? 1.12 : 1; return { t, p: p.sub(t).multiplyScalar(k).add(t) };
  }
  kill() { this.tl?.kill(); this.tl = null; this.follow = null; }
  fly(v, dur = 2.4) { if (Q.has('fast')) dur = .02;
    this.kill(); const { p, t } = this.view(v), c0 = this.cam.position.clone(), t0 = this.ctl.target.clone(), o0 = c0.clone().sub(t0), o1 = p.clone().sub(t), s0 = new T.Spherical().setFromVector3(o0), s1 = new T.Spherical().setFromVector3(o1); let dth = s1.theta - s0.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth));
    const st = { k: 0 }, sp = new T.Spherical(); this.tl = gsap.to(st, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: () => { const k = st.k; this.ctl.target.lerpVectors(t0, t, k); sp.set(s0.radius * Math.pow(s1.radius / s0.radius, k), s0.phi + (s1.phi - s0.phi) * k, s0.theta + dth * k); this.cam.position.setFromSpherical(sp).add(this.ctl.target); }, onComplete: () => { this.tl = null; } });
  }
  home() { this.fly(this.zone.home, 2); }
  /** 登記可點選物件 */
  pick(obj, info) { obj.userData.pick = info; this.picks.push(obj); info.zone ||= null; return obj; }
  hitAt(e) {
    this.ptr.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); this.ray.setFromCamera(this.ptr, this.cam);
    const vis = this.picks.filter(o => { let p = o; while (p) { if (!p.visible && p !== o) return false; if (p === this.zone.group) return true; p = p.parent; } return false; });
    const h = this.ray.intersectObjects(vis, true)[0]; if (!h) return null; let o = h.object; while (o && !o.userData.pick) o = o.parent; return o && { o, i: o.userData.pick, p: h.point };
  }
  bindPick() {
    let d = null, lastH = 0; const c = this.canvas;
    c.addEventListener('pointerdown', e => { d = [e.clientX, e.clientY, performance.now()]; });
    c.addEventListener('pointerup', e => { if (!d || !this.zone) return; const m = Math.hypot(e.clientX - d[0], e.clientY - d[1]), t = performance.now() - d[2]; d = null; if (m > 8 || t > 600) return; const h = this.hitAt(e); if (h) this.onPick?.(h); else this.onPick?.(null); });
    c.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.buttons || !this.zone || performance.now() - lastH < 90) return; lastH = performance.now(); const h = this.hitAt(e); c.style.cursor = h ? 'pointer' : 'grab'; this.onHover?.(h, e); });
  }
  project(v) { const p = v.clone().project(this.cam); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, on: p.z < 1 }; }
  frame() {
    const now = performance.now(), dt = Math.min((now - this.last) / 1000, .1); this.last = now; this.time += dt; const z = this.zone; if (!z) return;
    z.update?.(dt, this.time, this); for (const f of this.ticks) f(dt, this.time);
    if (this.follow) this.follow(dt);
    this.ctl.update(); const m = z.floor; if (m != null) this.cam.position.y = Math.max(this.cam.position.y, typeof m === 'function' ? m(this.cam.position.x, this.cam.position.z) : m);
    if (this.sd) { const s = z.shadow || 30, u = this.sky.material.uniforms, st = z.shadowAt || this.ctl.target, d = this.sd.clone().normalize(), g = s / 1024 * 8; u.s.value.copy(d); this.sun.target.position.set(Math.round(st.x / g) * g, st.y, Math.round(st.z / g) * g); this.sun.position.copy(this.sun.target.position).addScaledVector(d, s * 4); }
    this.fr++; if (this.fr % 2 === 0) this.r.shadowMap.needsUpdate = true;
    this.r.render(this.scene, this.cam);
    this.acc += dt; this.cnt = (this.cnt || 0) + 1; if (this.acc > 1.5) { this.fps = this.cnt / this.acc; this.acc = this.cnt = 0; if (!this.fixQ && document.visibilityState === 'visible') { let d = this.dpr; if (this.fps < 32) d *= .85; else if (this.fps > 56) d *= 1.08; d = clamp(d, .65, this.maxDpr); if (Math.abs(d - this.dpr) > .03) { this.dpr = d; this.r.setPixelRatio(d); this.r.setSize(innerWidth, innerHeight, false); } } }
  }
}
