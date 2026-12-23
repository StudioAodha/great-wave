// The film: when each line runs, where the camera is, and the words on top. The picture itself is made in wave.js.
// Every frame is drawn from the time alone. Beats are 0.625 s (96 a minute), and the music uses the same times.
const T = { gather: 2.2, one: 3.125, loop: 3.75, loopEnd: 5, swell: 5, color: 6.25, move: 7.5, lift: 7.8, hero: 10, line: 11.4, wind: 12.8125, crash: 15, peak: 17.2, calm: 18.75, end: 20 };
const HOME = [0, 11.5], N = PICTURE.n;
// ---- unpack the picture: hokusai[n] is where dot n belongs, ink[n] is its color ----
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
const place = new Int16Array(bytes(PICTURE.pos)), light = new Uint8Array(bytes(PICTURE.ink));
const hokusai = [], ink = [];
for (let n = 0; n < N; n++) {
  const z = place[n * 3 + 2] / 1000, m = 16 / (16 + z), x = place[n * 3] / 1000, y = place[n * 3 + 1] / 1000;
  hokusai.push({ x: (x - HOME[0]) / m + HOME[0], y: (y - HOME[1]) / m + HOME[1], z, size: light[n * 6 + 3] / 200 / m, part: light[n * 6 + 4], free: light[n * 6 + 5] / 255 });
  ink.push([light[n * 6] / 255, light[n * 6 + 1] / 255, light[n * 6 + 2] / 255]);
}
const field = DotField(document.getElementById("sea"), N), x = document.getElementById("code").getContext("2d");
const code = CodeRun(wave, { ink, hokusai });
const colors = { word: "#79c9ee", number: "#ff8e62", knob: "#ffd9a8", name: "#f6ecd6", mark: "#8fa3c4", bar: "rgba(70,130,235,.42)" };
const panel = CodePanel(x, code.lines, { colors });

const mix = (a, b, k) => a + (b - a) * k, ramp = (t, a, b) => clamp((t - a) / (b - a)), out = (k) => 1 - (1 - clamp(k)) ** 3;
const LEFT = 120, TOP = 338, STEP = 60, GUT = 92;
// what runs when: [time the line lights, lines run so far, line index]
const RUN = [[T.one, 2, 1], [T.loop, 4, 2], [T.swell, 9, 8], [T.color, 10, 9], [T.move, 11, 10], [T.wind - .6, 12, 6]];
// When a slider is in use, hand holds its numbers and they replace the film's own.
let hand = null;
const FALL = .3125;                                     // a line's dot takes half a beat to reach the sea
const windAt = (t) => hand ? hand.WIND : t < T.wind ? 0 : t < T.peak ? 2.7 * (t < T.crash ? .5 * ((t - T.wind) / (T.crash - T.wind)) ** 1.25 : .5 + .5 * out((t - T.crash) / (T.peak - T.crash)) ** .9) : 2.7 * (1 - soft(ramp(t, T.peak, T.calm)));
const liftAt = (t) => { if (hand) return hand.LIFT; const u = ramp(t, T.lift, T.hero); return t < 2.95 ? 1 : mix(u, soft(u), .75); };
// N is how many dots the loop makes on this frame: 1, then faster and faster up to all of them. The code on screen shows the same number.
const countAt = (t) => t < 2.95 || t >= T.loopEnd ? N : 1 + Math.floor((N - 1) * ramp(t, T.loop, T.loopEnd) ** 3);
const knobsAt = (t) => ({ N: countAt(t), LIFT: liftAt(t), WIND: windAt(t) });
const firstAt = (t) => 5 * soft(ramp(t, T.swell - .45, T.swell + .1));

function camera(t) {
  const up = soft(ramp(t, T.lift + .6, T.hero + .9)), hook = t < T.gather + .6 ? 1 : 0, k = hook || up;
  const drift = sin(t * PI * 2 / T.end);
  const shake = t > T.crash && t < T.crash + 1 ? exp(-(t - T.crash) * 5) * sin((t - T.crash) * 46) * .08 : 0;
  const w = windAt(t) / 2.7;
  return { eye: [mix(0, drift * 1.1, k), mix(3, HOME[1] + .5 * drift, k)], view: mix(8.7, HOME[1], k) + shake, back: 16 - 1.1 * k * w - 1.1 * k * sin(PI * ramp(t, T.hero, T.wind + .6)), yaw: k * drift * .062,
    focus: 0, blur: mix(.55, .9, k), glow: .58 + .35 * exp(-Math.abs(t - T.hero - .06) * 5) * (t > T.hero - .2), sky: [.030, .050, .135], horizon: mix(.47, .62, k) };
}
function project(c, p) { const m = c.back / (c.back + p[2]); return [540 + ((p[0] - c.eye[0]) * m + c.eye[0]) * 100, 960 + ((p[1] - c.eye[1]) * m + c.eye[1] - c.view) * 100]; }

// Where every dot is at t, and a moment before, so fast dots leave a streak.
const FAST = [[T.gather, 2.95], [T.loop, T.swell + 1.4], [T.lift, T.hero + .1], [T.wind, T.calm + .1]];
function sea(t, c) {
  if (hand) { const { old, pos } = field, seen = hand.seen; old.set(pos); const got = place_(t, c); if (!seen) old.set(pos); hand.seen = true; return got; }
  const before = t - (t < T.lift ? .9 : .45) / 30, blur = FAST.some(([a, b]) => before >= a && t < b);
  if (blur) { place_(before, c); field.old.set(field.pos); for (let n = 0; n < N; n++) if (!field.size[n]) field.old[n * 3] = NaN; }
  const got = place_(t, c), { old, pos } = field;
  if (!blur) old.set(pos); else for (let n = 0; n < N; n++) if (old[n * 3] !== old[n * 3]) for (let i = 0; i < 3; i++) old[n * 3 + i] = pos[n * 3 + i];
  return got;
}
function place_(t, c) {
  const { pos, col, size } = field, knobs = knobsAt(t);
  const hook = t < 2.95;
  let i = -1; while (i + 1 < RUN.length && t >= RUN[i + 1][0] + (i + 1 < 2 ? 0 : FALL)) i++;
  const upto = hook || i > 4 || t > T.move ? 12 : i < 0 ? 0 : RUN[i][1];
  const since = i < 0 ? 0 : t - RUN[i][0] - FALL, wide = i === 2 || i === 3;           // the change spreads from where the dot fell
  const grow = ramp(t, T.loop, T.loopEnd);
  const now = upto ? code.run(upto, { t: hand ? hand.clock : t, knobs }) : [], was = wide && since < 1.3 ? code.run(RUN[i - 1][1], { t, knobs }) : null;
  const pull = hook ? ramp(t, T.gather, 2.9) : 0, hx = (GUT - 540) / 100, hy = (TOP + STEP - 14 - 960) / 100 + c.view;
  const hit = t - T.hero;
  size.fill(0);
  for (const p of now) {
    const n = p.n; let { x, y, z, size: s } = p, [r, g, b] = p.color, shine = 1;
    if (was) {
      const far = sqrt(n / N), k = soft((since - far * .75) / .5), q = was[n], ring = exp(-(((since - far * .75 - .1) / .12) ** 2));
      x = mix(q.x, x, k); y = mix(q.y, y, k) - ring * .35; z = mix(q.z, z, k); r = mix(q.color[0], r, k); g = mix(q.color[1], g, k); b = mix(q.color[2], b, k); shine += ring * 1.6;
    }
    if (upto === 4 || upto === 2) { const age = upto === 2 ? 1 : (grow - Math.cbrt(n / N)) * (T.loopEnd - T.loop) + max(0, t - T.loopEnd), a = clamp(age / .28); y -= (1 - a) ** 2 * 1.6; shine += (1 - a) * 2.2; s *= .5 + .5 * a; }
    if (n === 0 && t > T.one && t < T.loop + .7) { const big = 1 - soft(ramp(t, T.loop + .1, T.loop + .7)), land = clamp((t - T.one - FALL) * 40); s = mix(s, 8 + 2 * sin(t * 9), big) * land; shine += big * .5; r = mix(r, 1, big); g = mix(g, .8, big); b = mix(b, .55, big); }
    if (pull) { const k = clamp(pull * 1.55 - .55 * clamp(sqrt((x - hx) ** 2 + (y - hy) ** 2) / 16)) ** 2.4, w = (1 - k) * k * 5; const dx = x - hx, dy = y - hy; x = hx + dx * (1 - k) - dy * w * .22; y = hy + dy * (1 - k) + dx * w * .22; z *= 1 - k; shine *= (1 - k) ** 1.5 * .97 + .03; }
    if (p.rising) { const e = p.rising ** 2 * .55; shine += e * 1.5; r = mix(r, 1, e); g = mix(g, .95, e); b = mix(b, .85, e); }   // the building edge glows
    if (p.part === 0) { s *= .75 + .25 * sin((hand ? hand.clock : t) * PI * .6 * (1 + (n % 3)) + n); }
    if (hit > -.05 && hit < 1) shine += .5 * exp(-(((hit * 15 - sqrt((x - 1.1) ** 2 + (y - 12) ** 2)) / 1.3) ** 2));
    pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z; size[n] = s;
    col[n * 3] = r * shine; col[n * 3 + 1] = g * shine; col[n * 3 + 2] = b * shine;
  }
  return { count: now.length, knobs };
}

function spark(px, py, r, a) { const g = x.createRadialGradient(px, py, 0, px, py, r * 5); g.addColorStop(0, `rgba(255,190,130,${a})`); g.addColorStop(.18, `rgba(255,150,95,${.55 * a})`); g.addColorStop(1, "rgba(255,120,70,0)"); x.fillStyle = g; x.fillRect(px - r * 5, py - r * 5, r * 10, r * 10); x.fillStyle = `rgba(255,240,220,${a})`; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }

function words(t, c, { count, knobs }) {
  x.clearRect(0, 0, 1080, 1920);
  // opening and closing title
  const title = t < 3 ? 1 - ramp(t, 2.2, 2.4) : out(ramp(t, 18.6, 18.95));
  if (title > 0) { x.globalAlpha = title; x.textAlign = "left"; x.fillStyle = "#fff6e4"; x.shadowColor = "rgba(4,6,15,.9)"; x.shadowBlur = 30; x.font = "800 104px G"; x.letterSpacing = "-3px"; x.fillText("72,000 dots", 116, 376); x.fillText("make this picture.", 116, 484); x.letterSpacing = "0px"; x.shadowBlur = 0; x.globalAlpha = 1; }
  const show = (v) => Number.isInteger(v) ? String(v) : v.toFixed(2);
  if (t > 2.5 && t < T.hero + .5) {
    let i = -1; while (i + 1 < 5 && t >= RUN[i + 1][0]) i++;
    const lifting = t >= T.lift, first = firstAt(t), at = i < 0 ? 0 : t - RUN[i][0];
    const now = t < T.one ? 0 : lifting ? 5 : i === 1 && t > T.loop + .3 ? 3 : RUN[i][2], done = i < 0 ? 0 : RUN[i][1];
    const alpha = ramp(t, 2.92, 3.08) * (1 - ramp(t, T.hero - .1, T.hero + .35));
    panel.draw({ left: LEFT, top: TOP, first, now, done: max(done, first > 4 ? 8 : 0), alpha, knobs: { N: show(knobs.N), LIFT: show(knobs.LIFT), WIND: show(knobs.WIND) }, hot: lifting ? "LIFT" : "", note: t > T.loop && t < T.swell + .2 ? "dots.length = " + count.toLocaleString("en-US") : "", pulse: exp(-at * 5) });
    // the marker is a dot. When a line runs, a dot falls from it into the sea.
    const gy = TOP + (now - first) * STEP - 14; spark(GUT, gy, 8 + 3 * exp(-at * 6), alpha * (t < T.one ? ramp(t, 2.7, 2.9) : 1));
    if (i >= 0 && i !== 1 && at < FALL) { const k = at / FALL, [ex, ey] = project(c, [0, 18.6, 15]), sy = TOP + (RUN[i][2] - first) * STEP - 14; for (let j = 0; j < 7; j++) { const q = max(0, k - j * .035); spark(mix(GUT, ex, q), mix(sy, ey, q * q), 9 - j, (1 - j / 8) * .9); } }
  }
  // the first dot lands, and light runs out from it over the empty sea
  if (t > T.one + FALL && t < T.loop + 1) for (let i = 0; i < 4; i++) {
    const u = (t - T.one - FALL - i * .11) / 1.1; if (u <= 0 || u >= 1) continue;
    const R = 13 * out(u), a = (1 - u) ** 1.6 * (.75 - i * .13);
    for (let j = 0; j < 150; j++) { const w = j / 150 * PI * 2 + i, [px, py] = project(c, [cos(w) * R, 18.6, 15 + sin(w) * R * .8]); x.globalAlpha = a; x.fillStyle = i ? "#6fa8ff" : "#ffd9b0"; x.beginPath(); x.arc(px, py, 2.6 - sin(w) * 1.1, 0, 7); x.fill(); }
    x.globalAlpha = 1;
  }
  // one line left, and one number
  if (t > T.line && t < 18.5) {
    const k = knobs.WIND, alpha = out(ramp(t, T.line, T.line + .45)) * (1 - ramp(t, 18.1, 18.4)), hot = t >= T.wind ? "WIND" : "";
    panel.line(6, LEFT, 356, { alpha, scale: 1.68, hot, knobs: { WIND: show(k) }, each: k < 1.35 ? null : (g, px, py, j) => {
      const s = max(0, k - 1.35 - rnd(j + 40) * .25 - j * .02); g.translate(px + s * (rnd(j) - .35) * 620, py - s * (180 + 330 * rnd(j + 9)) + s * s * 260); g.rotate(s * (rnd(j + 20) - .5) * 5); g.globalAlpha *= 1 - ramp(s, .7, 1.25);
    } });
  }
}
function render(t) { t = min(T.end, max(0, t)); const c = camera(t), s = sea(t, c); field.draw(c); words(t, c, s); }
