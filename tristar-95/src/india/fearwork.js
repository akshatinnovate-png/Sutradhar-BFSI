// makes the voices of fear.js away from the picture, so that no frame waits for them
import { MAKE } from './fear.js';
onmessage = e => { const k = e.data, d = MAKE[k](Math.random); let m = 1e-4; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] *= .9 / m; postMessage([k, d], [d.buffer]); };
