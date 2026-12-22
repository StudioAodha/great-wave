// codepanel.js: show and run a real function. Reusable, no libraries.
//   const code = CodeRun(WAVE, { ink, hokusai });   the function, the text shown is the text that runs
//   code.run(upto, { t, knobs })                    runs only the lines up to `upto`, word for word. knobs.NAME replaces the number in `let NAME = 0;`
//                                                   or `const NAME = 1;`, and nothing else. Draw the same knobs, so the number shown is the one that runs.
//   CodePanel(ctx, code.lines, look).draw({...})    draws a few of those lines, with the running one marked
const KNOB = /^(let|const) ([A-Z]+) = \d+;/;             // a line that sets one plain number
window.CodeRun = function (fn, given) {
  const lines = fn.toString().replace(/\r/g, "").split("\n").slice(1, -1).map((l) => l.replace(/^ {2}/, "")).filter((l) => !/^return /.test(l));
  const made = {}, names = Object.keys(given);
  const make = (upto) => {
    const lit = lines.slice(0, upto).map((l) => l.replace(KNOB, "$1 $2 = knobs.$2;"));
    const open = lit.join("\n").split("{").length - lit.join("\n").split("}").length;
    return new Function("t", "knobs", ...names, lit.join("\n") + "\n" + "}".repeat(open) + "\nreturn dots;");
  };
  return { lines, run: (upto, { t, knobs }) => (made[upto] ??= make(upto))(t, knobs, ...names.map((n) => given[n])) };
};
window.CodePanel = function (x, lines, { font = "Code", size = 44, step = 60, colors }) {
  const cw = size * .6, kind = (s) => /^(const|let|for|of|new|return|function)$/.test(s) ? "word" : /^\d/.test(s) ? "number" : /^[A-Z]{2,}$/.test(s) ? "knob" : /^[\w$]+$/.test(s) ? "name" : "mark";
  // One line. knobs changes only the number in a `let NAME = 0;` line, and it is the number in use on this frame.
  function line(i, left, y, { alpha = 1, knobs = {}, scale = 1, hot = "", each }) {
    const m = KNOB.exec(lines[i]), text = m && knobs[m[2]] !== undefined ? `${m[1]} ${m[2]} = ${knobs[m[2]]};` : lines[i];
    x.textAlign = "left"; x.textBaseline = "alphabetic"; let at = 0; const remark = text.indexOf("//");
    for (const [s] of text.matchAll(/[A-Za-z_$]\w*|\d[\d.]*|\s+|[^\w\s]/g)) {
      const k = remark >= 0 && at >= remark ? "mark" : kind(s); x.fillStyle = colors[k];
      const px = left + at * cw * scale; at += s.length; if (!s.trim()) continue;
      const lit = k === "number" && m && m[2] === hot; x.font = `${lit || k === "knob" ? 800 : 500} ${size * scale}px ${font}`;
      if (each) { [...s].forEach((ch, j) => { x.save(); x.globalAlpha = alpha; each(x, px + j * cw * scale, y, at - s.length + j); x.fillText(ch, 0, 0); x.restore(); }); continue; }
      x.globalAlpha = alpha;
      if (lit) { x.shadowColor = colors.number; x.shadowBlur = 34; x.fillText(s, px, y); }
      x.fillText(s, px, y); x.shadowBlur = 0;
    }
    x.globalAlpha = 1;
  }
  // first: top line (can be between two lines while it scrolls). now: running line. done: how many lines have run.
  function draw({ left, top, first, rows = 8, now, done, alpha = 1, knobs = {}, hot = "", note = "", pulse = 0 }) {
    for (let i = Math.max(0, Math.floor(first)); i < Math.min(lines.length, Math.ceil(first + rows)); i++) {
      const row = i - first, y = top + row * step, edge = Math.max(0, Math.min(1, row + 1, rows - row)), a = alpha * edge ** 2; if (a <= .01) continue;
      if (i === now) {
        const g = x.createLinearGradient(left - 40, 0, left + 780, 0); g.addColorStop(0, colors.bar); g.addColorStop(1, "rgba(0,0,0,0)");
        x.globalAlpha = a * (.75 + .25 * pulse); x.fillStyle = g; x.beginPath(); x.roundRect(left - 22, y - step * .72, 800, step, 10); x.fill(); x.globalAlpha = 1;
      }
      line(i, left, y, { alpha: a * (i === now ? 1 : i < done ? .82 : lines[i].includes("//") ? .75 : .42), knobs, hot });
      if (note && !lines[i].trim() && i < now + 2) { x.globalAlpha = a; x.font = `500 ${size * .82}px ${font}`; x.fillStyle = colors.number; x.fillText(note, left, y); x.globalAlpha = 1; }
    }
  }
  return { draw, line, cw };
};
