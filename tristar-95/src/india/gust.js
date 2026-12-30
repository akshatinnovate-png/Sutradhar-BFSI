// The air an aircraft meets. k: strength of the up and down gusts in metres per second (1 light, 2.7 moderate, 5 severe, 9 extreme).
import { clamp, noise2, hash2 } from '../geo.js';
/** out: [along the nose, up, to the right, rolling], added to the air that meets the wing */
export function gust(t, k, V, agl, out) {
  const s = k * (agl < 300 ? .55 + agl / 670 : 1) * clamp(V / 190, .5, 1) * (.6 + .8 * clamp(noise2(t * .07, 13) + .35, 0, 1)); // rough air comes in patches
  let u = (noise2(t * .22, 3) * 1.1 + noise2(t * .75, 9) * 1.15 + noise2(t * 1.9, 1) * .75 + noise2(t * 4.6, 5) * .28) * 1.95;
  if (k > 2) { const c = Math.floor(t / 23), h = hash2(c, 77) / 4294967296, x = (t - c * 23 - 3 - h * 14) / 1.7; if (x > 0 && x < 1) u += (h * 97 % 1 < .3 ? -1 : 1) * (1 - Math.cos(6.2832 * x)) * clamp((k - 2) / 2, 0, 1) * clamp(agl / 160, 0, 1) * 1.15; } // every now and then the floor drops away
  out[0] = (noise2(t * .4, 23) + noise2(t * 1.3, 29) * .6) * s * .9; out[1] = u * s; out[2] = (noise2(t * .5, 77) * 1.1 + noise2(t * 1.6, 41) * .8) * s; out[3] = (noise2(t * .6, 51) + noise2(t * 1.7, 61) * .7) * s * .015 * clamp(200 / V, 1, 2.2) * clamp(.3 + agl / 120, 0, 1); return out;
}
