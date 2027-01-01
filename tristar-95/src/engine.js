// Wires renderer, atmosphere, clouds, terrain and post into one camera-relative world.
import { mist } from './fx/mist.js';
import * as T from '../lib/three.module.min.js';
import { Atmosphere } from './fx/atmosphere.js';
import { Clouds } from './fx/clouds.js';
import { Pipeline } from './fx/post.js';
import { Terrain } from './world/terrain.js';
import { Area, AREA } from './world/area.js';
import { ecef, enu, geodetic, D2R, clamp, lerp, smooth, R } from './geo.js';
export const WEATHER = {
  winter: { cover: .2, base: 4300, top: 6200, density: .8, cirrus: .45, haze: .6, fog: .13, wind: 3, dir: 310, turb: .12, snow: 1 },
  snowfall: { cover: 1.25, base: 2500, top: 5200, density: 1, cirrus: .5, haze: 7, vis: 4000, fog: .12, wind: 5, dir: 330, turb: .3, snow: 1, fall: 1 },
  valley: { cover: .16, base: 4900, top: 7200, density: .85, cirrus: .35, haze: .5, fog: 0, wind: 4, dir: 300, turb: .15 },
  clear: { cover: .02, base: 1500, top: 3500, density: .8, cirrus: .15, haze: 1.8, fog: 0, wind: 3, dir: 290, turb: .1 },
  fair: { cover: .34, base: 1300, top: 4200, density: 1, cirrus: .4, haze: 2.4, fog: 0, wind: 6, dir: 270, turb: .25 },
  monsoon: { cover: .66, base: 850, top: 9500, density: 1.35, cirrus: .8, haze: 3.4, vis: 7000, fog: .12, wind: 13, dir: 235, turb: .8, rain: 1 },
  storm: { cover: .92, base: 750, top: 11500, density: 1.5, cirrus: .9, haze: 4, vis: 5000, fog: .1, wind: 14, dir: 250, turb: 1.05, rain: 1, storm: 1 },
  overcast: { cover: .93, base: 900, top: 3000, density: 1.1, cirrus: .5, haze: 3, vis: 16000, fog: .1, wind: 8, dir: 90, turb: .3 },
  winterfog: { cover: .06, base: 1800, top: 3200, density: .7, cirrus: .3, haze: 5, vis: 900, fog: .5, wind: 1, dir: 300, turb: .03 },
  dust: { cover: .1, base: 2600, top: 4800, density: .7, cirrus: .25, haze: 8, vis: 2500, fog: .15, wind: 14, dir: 280, turb: .5 }
};
export const QUALITY = {
  low: { px: .7, samples: 0, clouds: .33, steps: 40, detail: 1.35, ssr: 0, rays: 0, shadow: 1024, scatter: .35 },
  medium: { px: .85, samples: 0, clouds: .4, steps: 56, detail: 1.75, ssr: 1, rays: 1, shadow: 2048, scatter: .7 },
  high: { px: 1, samples: 4, clouds: .5, steps: 76, detail: 2.2, ssr: 1, rays: 1, shadow: 2048, scatter: 1 },
  ultra: { px: 1.5, samples: 4, clouds: .6, steps: 110, detail: 2.8, ssr: 1, rays: 1, rich: 1, shadow: 4096, scatter: 1.4 }
};
/** from the finest picture to the lightest one: resolution goes first, because the enlargement is sharpened; effects follow; the aircraft and the ground stay */
export const LADDER = [
  { px: 1.5, samples: 4, clouds: .6, steps: 96, detail: 2.6, ssr: 1, rays: 1, rich: 1, shadow: 4096, scatter: 1.25 }, { px: 1.25, samples: 4, clouds: .55, steps: 88, detail: 2.5, ssr: 1, rays: 1, rich: 1, shadow: 4096, scatter: 1.25 }, { px: 1, samples: 4, clouds: .5, steps: 72, detail: 2.4, ssr: 1, rays: 1, rich: 1, shadow: 4096, scatter: 1.25 },
  { px: 1, samples: 4, clouds: .45, steps: 58, detail: 2.1, ssr: 1, rays: 1, shadow: 2048, scatter: 1 }, { px: .88, samples: 4, clouds: .4, steps: 52, detail: 2.0, ssr: 1, rays: 1, shadow: 2048, scatter: .85 }, { px: .8, samples: 4, clouds: .36, steps: 46, detail: 1.85, ssr: 1, rays: 1, shadow: 2048, scatter: .8 },
  { px: .72, samples: 0, clouds: .33, steps: 40, detail: 1.7, ssr: 0, rays: 1, shadow: 1024, scatter: .7, ao: 1 }, { px: .64, samples: 0, clouds: .30, steps: 34, detail: 1.55, ssr: 0, rays: 0, shadow: 1024, scatter: .6, ao: 1 }, { px: .56, samples: 0, clouds: .26, steps: 28, detail: 1.4, ssr: 0, rays: 0, shadow: 1024, scatter: .5, ao: 0 }, { px: .48, samples: 0, clouds: .24, steps: 24, detail: 1.3, ssr: 0, rays: 0, shadow: 1024, scatter: .4, ao: 0 }];
/** what each choice may use of it: [best step, lightest step, pictures a second to hold]. They do not overlap, only "auto" may use everything */
const B0 = LADDER[2];
/** Best on a chip that cannot draw it at full size: everything stays in the picture, and sharpness is traded where the eye looks last (a big screen's every pixel, the clouds' finest steps, the shadow map), so that it is smooth as well */
export const FINE = [LADDER[0], LADDER[1], B0, { ...B0, samples: 2, clouds: .45, steps: 60, shadow: 2048 }, { ...B0, px: .9, samples: 2, clouds: .42, steps: 54, shadow: 2048 }, { ...B0, px: .8, samples: 2, clouds: .38, steps: 48, shadow: 2048, detail: 2.2 }, { ...B0, px: .72, samples: 2, clouds: .35, steps: 42, shadow: 2048, detail: 2.0, scatter: 1 }];
export const LOOKS = { auto: [0, 9, 57], best: [0, 6, 54, FINE], mid: [3, 5, 50], fast: [6, 9, 57] };
export class Engine {
  constructor(canvas, airports, opt = {}) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: !opt.noRev, stencil: false }); r.autoClear = false; r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.info.autoReset = false;
    this.scene = new T.Scene(); this.fx = new T.Scene(); this.fx.matrixWorldAutoUpdate = true; this.cam = new T.PerspectiveCamera(55, 1, 1, 1.2e6); this.scene.add(this.cam);
    this.atm = new Atmosphere(r); this.clouds = new Clouds(r, this.atm); this.pipe = new Pipeline(r, this.atm, this.clouds);
    this.shared = { ...this.atm.u, ...this.clouds.su, uAmb: { value: new T.Color() }, uSunC: { value: new T.Color() }, uTime: { value: 0 }, uNight: { value: 0 }, uWind: { value: 1 }, uShMap: { value: null }, uShMat: { value: new T.Matrix4() }, uShOn: { value: 0 }, uRich: { value: 0 }, ...AREA.U }; AREA.on = true; this.area = new Area(r);
    this.terrain = new Terrain(r, this.scene, this.shared, airports, opt);
    this.sun = new T.DirectionalLight(0xffffff, 1); this.sun.castShadow = true; const c = this.sun.shadow; c.mapSize.set(2048, 2048); c.camera.left = c.camera.bottom = -48; c.camera.right = c.camera.top = 48; c.camera.near = 1; c.camera.far = 400; c.bias = r.capabilities.reversedDepthBuffer ? .0004 : -.0004; c.normalBias = .06; this.scene.add(this.sun, this.sun.target);
    this.hemi = new T.HemisphereLight(0xffffff, 0x888888, 1); this.scene.add(this.hemi);
    this.keepSize = !!opt.keepSize; this.camE = ecef(20, 73, 1000); this.look = { q: new T.Quaternion() }; this.wx = { ...WEATHER.fair }; this.wxT = { ...WEATHER.fair }; this.time = 0; this.date = Date.UTC(1995, 10, 26, 6, 30); this.sunDir = new T.Vector3(); this.up = new T.Vector3(); this.exposure = 1; this.tint = 1; this.ana = 1; this.grain = 1; this.anchor = null; this.sunScreen = new T.Vector4();
    this.env(); this.setQuality(opt.quality || 'high');
  }
  setQuality(q) { this.q = typeof q === 'string' ? { ...QUALITY[q], name: q } : q; this.pipe.samples = this.q.samples; this.clouds.scale = this.q.clouds; this.clouds.u.uSteps.value = this.q.steps; this.clouds.u.uRays.value = this.q.rays; this.pipe.u.uSSR.value = this.q.ssr; this.terrain.detail = this.q.detail; this.shared.uRich.value = this.q.rich || 0; this.pipe.uFin.uFxaa.value = 1; this.pipe.aoOn = this.q.ao ?? 2; if (this.onQuality) this.onQuality(this.q); if (this.sun.shadow.map && this.sun.shadow.mapSize.x !== this.q.shadow) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } this.sun.shadow.mapSize.set(this.q.shadow, this.q.shadow); this.resize(); }
  resize() { const c = this.r.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight, dp = Math.min(devicePixelRatio || 1, 2), p = this.q.px > 1 ? Math.min(this.q.px, dp) : this.q.px; this.r.setPixelRatio(1); const W = Math.max(64, Math.round(w * p)), H = Math.max(64, Math.round(h * p)), CW = this.keepSize ? Math.max(W, Math.round(w * Math.min(dp, 1.5))) : W, CH = this.keepSize ? Math.max(H, Math.round(h * Math.min(dp, 1.5))) : H; if (c.width !== CW || c.height !== CH) this.r.setSize(CW, CH, false); this.pipe.CW = CW; this.pipe.CH = CH; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.W !== W || this.H !== H || this._s !== this.pipe.samples || this._c !== this.clouds.scale) this.pipe.resize(W, H); this._s = this.pipe.samples; this._c = this.clouds.scale; this.W = W; this.H = H; }
  env() { // tiny analytic sky dome used to prefilter the aircraft's image-based lighting
    this.pm = new T.PMREMGenerator(this.r); this.envU = { ...this.atm.u, uGnd: { value: new T.Color(.1, .1, .08) }, uSunC: this.shared.uSunC, uCloudy: { value: 0 } };
    const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, side: T.BackSide, depthWrite: false, uniforms: this.envU, vertexShader: 'in vec3 position; uniform mat4 modelViewMatrix,projectionMatrix; out vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'precision highp float; precision highp sampler2D;' + SKYGLSL() + 'in vec3 d; out vec4 o; uniform vec3 uGnd,uSunC; uniform float uCloudy; void main(){ vec3 n=normalize(d); float m=dot(n,uUp); vec3 s=skyLight(normalize(n+uUp*max(0.,.01-m))); vec3 g=mix(uGnd,s,.25*exp(m*6.)); vec3 c=mix(g,s,smoothstep(-.03,.02,m)); c+=uSunC*exp((dot(n,uSunDir)-1.)*420.)*1.4; o=vec4(min(c,vec3(60.)),1.); }' });
    this.envScene = new T.Scene(); this.envScene.add(new T.Mesh(new T.SphereGeometry(5, 32, 24), m)); this.envT = 0; this.envRT = null;
  }
  sunFrom(ms) { // low-precision solar ephemeris -> ECEF direction
    const d = ms / 86400000 + 2440587.5 - 2451545, g = (357.529 + .98560028 * d) * D2R, L = 280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g), e = 23.439 * D2R, l = L * D2R; const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), dec = Math.asin(Math.sin(e) * Math.sin(l)), gm = (280.46061837 + 360.98564736629 * d) * D2R, o = ra - gm; this.sunDir.set(Math.cos(dec) * Math.cos(o), Math.cos(dec) * Math.sin(o), Math.sin(dec)); return this.sunDir;
  }
  setWeather(k) { this.wxT = { rain: 0, snow: 0, fall: 0, storm: 0, ...WEATHER[k] }; this.wxName = k; }
  update(dt) {
    this.dt = dt; this.time += dt; const w = this.wx, t = this.wxT, k = 1 - Math.exp(-dt * .5), win = this.clouds.su.uWin.value; for (const i in t) if (typeof t[i] === 'number') w[i] = lerp(w[i] ?? 0, this.see && i === 'fog' ? 0 : this.see === Infinity && i === 'haze' ? .3 : t[i], k);
    const r = Math.hypot(...this.camE), alt = r - R; this.alt = alt; this.up.set(this.camE[0] / r, this.camE[1] / r, this.camE[2] / r); this.sunFrom(this.date); const mu = this.sunDir.dot(this.up); this.mu = mu;
    if ((this.gn = (this.gn || 0) + 1) % 40 === 1 && this.terrain) { const g = geodetic(this.camE); let m = 1e9; for (const [a, b] of [[0, 0], [.05, 0], [-.05, 0], [0, .06], [0, -.06]]) { const h = this.terrain.heightAt(g.lat + a, g.lon + b); if (this.terrain.hz) m = Math.min(m, h); } this.gT = m < 1e8 ? Math.max(0, m) : 0; } { const u = this.clouds.u.uGnd; u.value = this.time < 3 ? this.gT || 0 : lerp(u.value, this.gT || 0, 1 - Math.exp(-dt * .25)); } this.clouds.setCamera(this.camE, this.up, alt, w, dt); this.atm.update(dt, alt, this.up, this.sunDir, w.haze);
    this.veil = 1 - .93 * smooth(.85, 1.15, w.cover) * smooth(w.top, w.base, alt); const night = smooth(.02, -.12, mu); this.night = night; const amb = this.atm.ambient, s = this.shared; const moon = night * .0022; s.uAmb.value.setRGB(amb.r + moon * .7, amb.g + moon * .85, amb.b + moon * 1.2); s.uSunC.value.copy(this.atm.sunCol); const gry = smooth(.4, .95, w.cover) * smooth(w.top + 200, w.base, alt); if (gry > .01) { const a = s.uAmb.value, l = (a.r + a.g + a.b) / 3 * 1.1, q = gry * .8; a.r = lerp(a.r, l, q); a.g = lerp(a.g, l, q); a.b = lerp(a.b, l * 1.03, q); } if (win > 0) { const k = .075 * win * Math.max(0, mu) * (.35 + .65 * this.veil), c = s.uSunC.value; s.uAmb.value.r += c.r * k; s.uAmb.value.g += c.g * k; s.uAmb.value.b += c.b * k; } /* light thrown back up by the snow */ s.uTime.value = this.time; s.uNight.value = smooth(.06, -.06, mu); s.uWind.value = clamp(.45 + w.wind / 12, .4, 1.7);
    for (const u of [this.pipe.u, this.clouds.u]) { u.uAmb.value.copy(s.uAmb.value); u.uSunC.value.copy(s.uSunC.value); } this.pipe.u.uStars.value = night; this.pipe.u.uMoonI.value = night; this.clouds.u.uGndGlow.value.setRGB(.004 * night, .0025 * night, .001 * night);
    { const a = s.uAmb.value, c = s.uSunC.value, q = mist(this.see || t.vis || Infinity, this.time < 2 ? 1 : 1 - Math.exp(-dt * 1.1), Math.max(0, alt - this.clouds.u.uGnd.value), this.up, this.clear || 0, a, c, mu, night, this.airfield ? 1 : 0), d = Math.max(0, mu) / Math.PI * .5 * (1 - q.thru); this.fogT = q.t; a.r += c.r * d; a.g += c.g * d; a.b += c.b * d; c.multiplyScalar(q.thru); } // under fog the sun turns into light from everywhere
    const lum = (s.uAmb.value.r + s.uAmb.value.g + s.uAmb.value.b) / 3 + (s.uSunC.value.r + s.uSunC.value.g * 2) / 3 * .045; const ex = clamp(1.15 / Math.pow(lum + .0025, .80), .5, 30); this.exposure += (ex * (this.ev || 1) - this.exposure) * (this.time < 2 ? 1 : 1 - Math.exp(-dt * 1.5));
    this.sun.color.copy(s.uSunC.value); this.sun.intensity = this.veil; const g = this.envU.uGnd.value; g.setRGB(lerp(.09, .5, win) * (s.uSunC.value.r * Math.max(0, mu) / Math.PI + s.uAmb.value.r), lerp(.085, .5, win) * (s.uSunC.value.g * Math.max(0, mu) / Math.PI + s.uAmb.value.g), lerp(.07, .52, win) * (s.uSunC.value.b * Math.max(0, mu) / Math.PI + s.uAmb.value.b)); this.hemi.intensity = 0;
    if ((this.envT -= dt) <= 0) { this.envT = this.time < 12 ? 3 : 7; const n = this.pm.fromScene(this.envScene, 0, .1, 20); if (this.envRT) this.envRT.dispose(); this.envRT = n; this.scene.environment = n.texture; this.envTex = n.texture; }
  }
  /** Compiles every shader one frame needs, all at once and without freezing the page: the frame is walked through, but each render only asks for its programs. */
  warm(frame, progress) { const r = this.r, real = r.render, L = []; let n = 0; r.render = (s, c) => { L.push(r.compileAsync(s, c).then(() => progress?.(++n / L.length), q => console.warn('compile', q.message))); }; try { frame(); } finally { r.render = real; } return Promise.race([Promise.all(L), new Promise(f => setTimeout(f, 120000))]); }
  /** cam pose already set: this.camE (double ECEF) and this.cam.quaternion; anchor = camera-relative shadow centre */
  draw(cockpit, ccam) {
    const c = this.cam; c.position.set(0, 0, 0); c.updateMatrixWorld(true); this.r.info.reset(); this.terrain.update(this.camE, this.alt);
    if (this.anchor) { this.sun.target.position.copy(this.anchor); this.sun.position.copy(this.anchor).addScaledVector(this.sunDir, 200); this.sun.target.updateMatrixWorld(); this.sun.updateMatrixWorld(); this.sun.visible = this.mu > -.06; const m = this.sun.shadow.map; this.shared.uShOn.value = m && this.sun.visible ? this.sun.shadow.camera.reversedDepth ? 2 : 1 : 0; if (m) { this.shared.uShMap.value = m.texture; this.sun.shadow.updateMatrices(this.sun); this.shared.uShMat.value.copy(this.sun.shadow.matrix); } } else this.shared.uShOn.value = 0;
    { const f = this.fwd || (this.fwd = new T.Vector3()); this.area.update(this.scene, this.camE, this.sunDir, this.up, f.set(0, 0, -1).applyQuaternion(c.quaternion), !!this.airfield, this.q.shadow, this.dt || .016); }
    const p = this.sunDir.clone().multiplyScalar(1000).project(c); const fw = new T.Vector3(0, 0, -1).applyQuaternion(c.quaternion).dot(this.sunDir), vis = fw > .1 && Math.abs(p.x) < 1.25 && Math.abs(p.y) < 1.25 ? 1 : 0; const hz = -Math.sqrt(2 * Math.max(this.alt, 1) / R); let tgt = vis * smooth(hz - .012, hz + .02, this.mu) * (this.sunOcc ? 0 : 1) * Math.exp(-(this.fogT || 0)) * (1 - .8 * smooth(.3, .9, this.wx.cover) * (this.alt < this.wx.base ? 1 : 0)); this.sunScreen.set(p.x * .5 + .5, p.y * .5 + .5, lerp(this.sunScreen.z, tgt, .15), 0);
    this.pipe.render(this.scene, c, this.camE, this.fx, cockpit, ccam, { exposure: this.exposure, tint: this.tint, ana: this.ana, grain: this.grain, time: this.time, sunScreen: this.sunScreen, g: this.g });
  }
}
import { SKY } from './fx/atmosphere.js'; const SKYGLSL = () => SKY;
