// The whole picture is made here. The video shows lines of wave(), and runs exactly the ones that are lit.
// 1 unit is 100 px. y points down, z points away. hokusai[n] and ink[n] are place and color of dot n (assets/picture.js).
function wave(t) {
  const N = 72000;
  const dots = [flat(0)];
  for (let n = 1; n < N; n++)
    dots.push(flat(n));

  let LIFT = 0;
  let WIND = 0;
  for (const p of dots) {
    p.y += sin(p.r - 3 * t) / 2;
    p.color = ink[p.n];
    p.move(hokusai[p.n], LIFT);
    p.blow(WIND, t);
  }  // @studioaodha
  return dots;
}

const FOAM = [0.5, 0.66, 0.86];
const { sin, cos, sqrt, exp, min, max, PI } = Math;
const clamp = (v) => min(1, max(0, v));
const soft = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
// Same number in, same number out. Whole-number math, so it never depends on rounding.
const rnd = (i) => { let h = Math.imul(i + 0x9e37, 0x85ebca6b); h = Math.imul(h ^ h >>> 15, 0xc2b2ae35); h = Math.imul(h ^ h >>> 13, 0x27d4eb2f); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

// A flat sea: every dot turns a little further and sits a little further out than the one before it.
function flat(n) {
  const turn = n * 2.39996, r = 26 * sqrt(n / 72000);
  return new Dot(n, cos(turn) * r, 18.6, sin(turn) * r + 15);
}

class Dot {
  constructor(n, x, y, z) { this.n = n; this.r = sqrt(x * x + (z - 15) ** 2); this.x = x; this.y = y; this.z = z; this.color = FOAM; this.size = 1.25; this.part = 2; this.rising = 0; }

  // Travel to a place in the picture. Low places fill first, and the crest comes last.
  move(to, k) {
    if (k <= 0) return;
    const late = 0.5 * clamp((20 - to.y) / 13.5) + 0.1 * rnd(this.n), go = soft(k * 1.6 - late);
    const arc = sin(go * PI);
    this.x += (to.x - this.x) * go - arc * 0.75;
    this.y += (to.y - this.y) * go - arc * 0.6;
    this.z += (to.z - this.z) * go - arc * 1.1;
    this.size += (to.size - this.size) * go;
    this.part = to.part; this.home = to; this.rising = arc;
  }

  // 0 to 1: the wave swells and curls. Past 1 it lets go, claws first, and the curl winds up into a spiral of dots.
  blow(k, t) {
    if (k <= 0) return;
    const a = rnd(this.n + 1e6), b = rnd(this.n + 2e6), c = rnd(this.n + 3e6), up = min(k, 1.5), high = this.part === 3 ? soft(this.home.free) : 0;
    this.y += sin(this.x * 0.9 - k * 5 + this.z * 0.4) * 0.16 * soft(k * 1.5) * (this.part < 2 ? 0 : this.part === 2 && this.home ? this.home.free : 1);   // the sky and Fuji don't swell. They wait, then get pulled in like the rest
    let dx = this.x - 1.3, dy = this.y - 12.2;
    const far = sqrt(dx * dx + dy * dy), tip = sqrt((this.x - 3.4) ** 2 + (this.y - 11) ** 2);
    const s = max(0, k - (this.part === 3 ? 0.95 + tip * 0.09 : 1.3 + tip * 0.075) - a * 0.16);
    const turn = high * up * 0.5 * exp(-(((far - 2.6) / 4.6) ** 2)) + s * 5.4 / (1 + far * 0.42) * (1 - exp(-s * 2));
    const wide = 1 + high * up * 0.05 + s * (0.04 + 0.5 * b ** 5), loose = s * s * 0.24 + s * 0.095;
    this.x = 1.3 + (dx * cos(turn) - dy * sin(turn)) * wide + (a - 0.5) * loose * 3;
    this.y = 12.2 + (dx * sin(turn) + dy * cos(turn)) * wide - high * up * 0.35 + (c - 0.5) * loose * 3;
    this.z += -high * up * 0.9 + s * (sin(turn + far) * 1.2 + (a - 0.6) * 3 * b);
  }
}
