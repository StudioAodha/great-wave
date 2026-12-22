// Plays the film, and lets you move LIFT and WIND by hand.
const $ = (id) => document.getElementById(id), music = $("music");
let playing = !matchMedia("(prefers-reduced-motion: reduce)").matches, t = 0, last = 0;

function frame(now) {
  const step = Math.min(.1, (now - last) / 1000); last = now;
  if (hand) { hand.clock += step; render(12); }
  else {
    if (playing) t = (t + step) % T.end;
    // the music keeps the time when the sound is on
    if (playing && !music.muted && !music.paused) t = Math.min(music.currentTime, T.end - .001);
    render(t);
    for (const [id, v] of [["lift", liftAt(t)], ["wind", windAt(t)]]) { $(id).value = v; $(id + "-now").textContent = v.toFixed(2); }
  }
  requestAnimationFrame(frame);
}
function film(on) {
  hand = null; playing = on; $("play").textContent = on ? "Pause" : "Play";
  if (on && !music.muted) { music.currentTime = t; music.play(); } else music.pause();
}
function byHand() {
  if (!hand) { film(false); hand = { clock: 0, seen: false }; }
  hand.LIFT = +$("lift").value; hand.WIND = +$("wind").value;
  $("lift-now").textContent = hand.LIFT.toFixed(2); $("wind-now").textContent = hand.WIND.toFixed(2);
}
$("play").onclick = () => film(!playing);
$("sound").onclick = () => { music.muted = !music.muted; $("sound").textContent = music.muted ? "Sound on" : "Sound off"; film(true); };
$("lift").oninput = $("wind").oninput = (e) => {
  // by hand, the other number begins where the finished picture has it
  if (!hand) { if (e.target.id === "wind") $("lift").value = 1; else $("wind").value = 0; }
  byHand();
};
if (!playing) film(false);
Promise.all(["500 40px Code", "800 40px Code", "800 40px G"].map((f) => document.fonts.load(f))).then(() => requestAnimationFrame((now) => { last = now; frame(now); }));
