{
const $ = id => document.getElementById(id);

// ---- Music ----
// Scales start on each semitone from low B-flat (MIDI 34), numbered from 0.
// The last one is the scale whose top note reaches the chosen highest note.
const LOW = 34, HIGHEST = 77;                              // low B-flat, high F
const FIRST_SAMPLE = 22, LAST_SAMPLE = 89;                 // an octave beyond at each end
// The two ways to fill 16 beats, as scale steps above the tonic, and the beats where a slur starts.
const CYCLES = {
  ninth:  { steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1], slurs: [0], says: 'up to the ninth and back down to the second' },
  octave: { steps: [0, 1, 2, 3, 4, 5, 6, 7, 7, 6, 5, 4, 3, 2, 1, 0], slurs: [0, 8], says: 'up to the octave, then from the octave back down' },
};
const LETTERS = 'CDEFGAB', NATURAL = [0, 2, 4, 5, 7, 9, 11];
// up: semitones above the tonic. fifths: key signature relative to the tonic's major key.
const TYPES = {
  major:      { name: 'major', up: [0, 2, 4, 5, 7, 9, 11], fifths: 0 },
  melodic:    { name: 'melodic minor', up: [0, 2, 3, 5, 7, 9, 11], down: [0, 2, 3, 5, 7, 8, 10], fifths: -3 },
  harmonic:   { name: 'harmonic minor', up: [0, 2, 3, 5, 7, 8, 11], fifths: -3 },
  dorian:     { name: 'Dorian', up: [0, 2, 3, 5, 7, 9, 10], fifths: -2 },
  phrygian:   { name: 'Phrygian', up: [0, 1, 3, 5, 7, 8, 10], fifths: -4 },
  lydian:     { name: 'Lydian', up: [0, 2, 4, 6, 7, 9, 11], fifths: 1 },
  mixolydian: { name: 'Mixolydian', up: [0, 2, 4, 5, 7, 9, 10], fifths: -1 },
  aeolian:    { name: 'Aeolian', up: [0, 2, 3, 5, 7, 8, 10], fifths: -3 },
  locrian:    { name: 'Locrian', up: [0, 1, 3, 5, 6, 8, 10], fifths: -5 },
};
const type = () => TYPES[$('type').value];
const cycle = () => CYCLES[$('cycle').value];
const span = () => 12 + (cycle() === CYCLES.ninth ? type().up[1] : 0); // semitones from the tonic to the top note
const SIGNATURES = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#']; // 7 flats to 7 sharps
const SIGNS = { '-2': 'bb', '-1': 'b', 0: 'n', 1: '#', 2: '##' };
const pretty = k => k.replace('b', '♭').replace('#', '♯');
// Of the ways to spell a tonic, take the one with the simplest key signature.
function keyOf(n) {
  const pc = (LOW + n) % 12;
  let best;
  for (let f = -7; f <= 11; f++) {                         // tonics along the circle of fifths, C = 0
    if ((((f * 7) % 12) + 12) % 12 !== pc) continue;
    const sig = f + type().fifths, cost = Math.abs(sig) * 100 + Math.abs(f) * 2 + (f > 0);
    if (Math.abs(sig) <= 7 && (!best || cost < best.cost)) best = { sig, cost, f };
  }
  const letter = 'FCGDAEB'[(best.f + 8) % 7], alter = Math.floor((best.f + 1) / 7);
  return { letter: LETTERS.indexOf(letter), alter, sig: best.sig, name: letter + (alter ? SIGNS[alter] : '') };
}
const alterIn = (sig, letter) => sig > 0 ? +'FCGDAEB'.slice(0, sig).includes(letter) : -'BEADGCF'.slice(0, -sig).includes(letter);
function midiAt(scale, step) {
  const d = cycle().steps[step], shape = step > 8 && type().down || type().up;
  return LOW + scale + shape[d % 7] + (d > 6 ? 12 : 0);
}
// One written note: VexFlow key such as "b/1", how far it is altered, and the sign to print.
// No pitch repeats within a bar of the pattern, so each bar's signs stand alone.
function written(scale, step, explicit) {
  const k = keyOf(scale), i = k.letter + cycle().steps[step], letter = LETTERS[i % 7], midi = midiAt(scale, step);
  const octave = Math.round((LOW + scale - k.alter - NATURAL[k.letter]) / 12) - 1 + Math.floor(i / 7);
  const alter = midi - 12 * (octave + 1) - NATURAL[i % 7];
  const usual = explicit ? 0 : alterIn(k.sig, letter);
  // Melodic minor lowers its 6th and 7th coming down: always mark them, as a reminder.
  const reminder = type().down && step > 8 && cycle().steps[step] > 4 && cycle().steps[step] < 7;
  return { key: letter.toLowerCase() + '/' + octave, alter, sign: alter !== usual || reminder ? SIGNS[alter] : '', name: letter + (alter ? SIGNS[alter] : '') + octave };
}
const title = n => pretty(keyOf(n).name) + ' ' + type().name;
const noteName = m => pretty(['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'][m % 12]) + (Math.floor(m / 12) - 1);
const lastScale = () => $('top').value - span() - LOW;
const nextScale = n => n >= lastScale() ? 0 : n + 1;
// Bassoon parts move to tenor clef when they climb: here, when the top note is above G4.
const clefOf = n => $('clef').value === 'auto' && LOW + n + span() > 67 ? 'tenor' : 'bass';
$('top').innerHTML = Array.from({ length: HIGHEST - 47 }, (_, i) => 48 + i).map(m =>
  `<option value="${m}">${noteName(m)}${{ 60: ', middle C', 72: ', C above middle C', 77: ', high F' }[m] || ''}</option>`).join('');
$('top').value = 72;
// ---- Settings, remembered in this browser ----
const FIELDS = ['type', 'cycle', 'tone', 'bpm', 'a4', 'climb', 'top', 'clef', 'acc', 'ahead', 'vol', 'click', 'count'];
let scale = 0;
try {
  const s = JSON.parse(localStorage.getItem('bassoon-scales') || '{}');
  for (const f of FIELDS) if (f in s) $(f).type === 'checkbox' ? $(f).checked = s[f] : $(f).value = s[f];
  if (!TYPES[$('type').value]) $('type').value = 'major';
  if (!CYCLES[$('cycle').value]) $('cycle').value = 'ninth';
  if (Number.isInteger(s.scale) && s.scale >= 0) scale = Math.min(s.scale, lastScale());
} catch {}
function save() {
  const s = { scale };
  for (const f of FIELDS) s[f] = $(f).type === 'checkbox' ? $(f).checked : $(f).value;
  try { localStorage.setItem('bassoon-scales', JSON.stringify(s)); } catch {}
}
// A half-typed or empty number keeps the last valid value in use.
const good = { bpm: 60, a4: 440 };
function num(f) {
  const el = $(f), v = parseFloat(el.value);
  if (v >= +el.min && v <= +el.max) good[f] = v;
  return good[f];
}

// ---- Notation ----
const VF = window.VexFlow;
let noteEls = [];
// Draw one slur over some notes, raised until it clears every note and stem. Returns its top.
function slur(svg, notes, ceiling, openStart, openEnd) {
  const tips = notes.map(n => [n.getAbsoluteX() + 6, Math.min(ceiling, n.getYs()[0] - 13, n.getStemDirection() > 0 ? n.getStemExtents().topY - 5 : 999)]);
  if (openStart) tips.unshift([tips[0][0] - 20, tips[0][1] - 5]);
  if (openEnd) tips.push([openEnd, tips[tips.length - 1][1] - 5]);
  const [a, ya] = tips[0], [z, yz] = tips[tips.length - 1], cx = Math.min(40, (z - a) / 4);
  const at = (p, q, u, t) => p * (1 - t) ** 3 + 3 * q * t * (1 - t) ** 2 + 3 * u * t * t * (1 - t);
  let h = 18;
  for (; h < 120; h += 2) {
    let t = 0;
    if (tips.every(([x, y]) => {
      while (t < 1 && at(a, a + cx, z - cx, t) + z * t ** 3 < x) t += .01;
      return at(ya, ya - h, yz - h, t) + yz * t ** 3 <= y + 1;
    })) break;
  }
  const arc = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  arc.setAttribute('d', `M${a} ${ya}C${a + cx} ${ya - h} ${z - cx} ${yz - h} ${z} ${yz}C${z - cx} ${yz - h - 3} ${a + cx} ${ya - h - 3} ${a} ${ya}Z`);
  arc.setAttribute('class', 'slur');
  svg.append(arc);
  return Math.min(ya, yz) - h * .75 - 6;
}
function draw(box, k, main) {
  box.textContent = '';
  const w = box.clientWidth;
  if (!VF || !w) return [];
  const perRow = w < 700 ? 2 : 4, rows = 4 / perRow;
  const W = perRow === 4 ? Math.max(780, w / 1.45) : Math.max(400, w / 1.6);
  const clef = clefOf(k), explicit = $('acc').checked, key = SIGNATURES[explicit ? 7 : keyOf(k).sig + 7];
  // Staff steps from the top line up to the highest note: leave that much more room above the staff.
  const [l, o] = written(k, 8).key.split('/');
  const above = LETTERS.indexOf(l.toUpperCase()) + 7 * o - (clef === 'bass' ? 26 : 30);
  const lift = Math.max(0, above * 5 + 4), H = 128 + lift, r = new VF.Renderer(box, VF.Renderer.Backends.SVG);
  r.resize(W, H * rows);
  const svg = box.querySelector('svg'), c = r.getContext();
  svg.setAttribute('viewBox', `0 0 ${W} ${H * rows}`);
  svg.style.width = '100%'; svg.style.height = 'auto';
  c.setFillStyle('currentColor'); c.setStrokeStyle('currentColor');
  const out = [];
  let top = 999, bottom = 0;
  for (let row = 0; row < rows; row++) {
    const probe = new VF.Stave(0, 0, 100).addClef(clef).addKeySignature(key);
    if (!row) probe.addTimeSignature('4/4');
    const head = probe.getNoteStartX(), bar = (W - 2 - head) / perRow, line = [];
    for (let i = 0; i < perRow; i++) {
      const b = row * perRow + i, first = i === 0;
      const st = new VF.Stave(first ? 1 : 1 + head + bar * i, row * H - 6 + lift, first ? head + bar : bar);
      if (first) { st.addClef(clef).addKeySignature(key); if (!row) st.addTimeSignature('4/4'); }
      if (b === 3) st.setEndBarType($('climb').value === '1' ? VF.Barline.type.DOUBLE : VF.Barline.type.REPEAT_END);
      st.setStyle({ fillStyle: 'currentColor', strokeStyle: 'currentColor' });
      st.setContext(c).draw();
      const notes = [0, 1, 2, 3].map(j => new VF.StaveNote({ clef, keys: [written(k, b * 4 + j).key], duration: 'q', autoStem: true }));
      notes.forEach((n, j) => {
        const { sign } = written(k, b * 4 + j, explicit);
        if (sign) n.addModifier(new VF.Accidental(sign), 0);
      });
      VF.Formatter.FormatAndDraw(c, st, notes);
      line.push(...notes);
    }
    // Slurs, split where the row breaks: a slur that carries on runs open past the row's end.
    const base = row * perRow * 4, starts = cycle().slurs;
    const cuts = [...new Set([base, ...starts.filter(b => b >= base && b < base + line.length)])];
    const crests = cuts.map((from, i) => {
      const to = cuts[i + 1] ?? base + line.length;
      return slur(svg, line.slice(from - base, to - base), row * H + lift + 25,
        !starts.includes(from), to < 16 && !starts.includes(to) && W - 4);
    });
    const roof = row * H + lift + 24, floor = roof + 60; // just outside the staff
    top = Math.min(top, ...crests, roof - 4);
    for (const n of line) {
      const y = n.getYs()[0], y1 = Math.min(roof, y - 12), y2 = Math.max(floor, y + 12);
      out.push({ el: n.getSVGElement(), x: n.getAbsoluteX(), y: y1, h: y2 - y1 });
      bottom = Math.max(bottom, y2 + 6);
    }
  }
  // Trim the picture to what was drawn.
  svg.setAttribute('viewBox', `0 ${top} ${W} ${bottom - top}`);
  svg.setAttribute('width', W); svg.setAttribute('height', bottom - top);
  if (main) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    g.setAttribute('class', 'glow'); g.setAttribute('width', 26); 
    g.setAttribute('rx', 6); g.style.display = 'none'; g.id = 'glow';
    svg.prepend(g);
  }
  return out;
}
let shown = 0, lit = -1;
function render() {
  noteEls = draw($('cur'), shown, true);
  $('name').textContent = title(shown);
  $('range').textContent = `${pretty(written(shown, 0).name)} to ${pretty(written(shown, 8).name)}`;
  $('cur').setAttribute('aria-label', title(shown) + ` scale in ${clefOf(shown)} clef` + `, ${cycle().says}`);
  const up = nextScale(shown), moving = $('climb').value !== '0' && $('ahead').checked;
  $('nextwrap').hidden = !moving;
  if (moving) {
    $('nextname').textContent = 'Next: ' + title(up) + (up ? '' : ', back at the bottom');
    $('next').setAttribute('aria-label', title(up) + ` scale in ${clefOf(up)} clef`);
    draw($('next'), up, false);
  }
  for (const b of $('keys').children) {
    b.textContent = pretty(keyOf(+b.dataset.k).name);
    b.setAttribute('aria-label', title(+b.dataset.k));
    b.setAttribute('aria-pressed', +b.dataset.k === shown % 12);
  }
  const oct = Math.floor(shown / 12);
  for (const b of $('octs').children) {
    b.setAttribute('aria-pressed', +b.dataset.o === oct);
    b.disabled = shown % 12 + 12 * b.dataset.o > lastScale();
  }
  light(lit);
}
function light(i) {
  noteEls[lit]?.el?.classList.remove('on');
  lit = i;
  const n = noteEls[i], g = $('glow');
  if (g) g.style.display = n ? '' : 'none';
  if (!n) return;
  n.el?.classList.add('on');
  g?.setAttribute('x', n.x - 7); g?.setAttribute('y', n.y); g?.setAttribute('height', n.h);
}

// ---- Sound ----
// Each note crossfades into the next, starting inside the sample's sustain,
// so there is no fresh attack between notes: one continuous slur.
const XF = 0.045, HEAD = 0.08;
const files = {}, buffers = {};
let ctx, bus, clickBus, voice = null;
const rate = () => num('a4') / 440;
const curve = up => Float32Array.from({ length: 33 }, (_, i) => Math.sin((up ? i : 32 - i) / 32 * Math.PI / 2));
const IN = curve(true), OUT = curve(false);
async function load() {
  let done = 0;
  await Promise.all(Array.from({ length: LAST_SAMPLE - FIRST_SAMPLE + 1 }, async (_, i) => {
    const r = await fetch(`straight/${FIRST_SAMPLE + i}.mp3`);
    if (!r.ok) throw new Error('sample ' + (FIRST_SAMPLE + i));
    files[FIRST_SAMPLE + i] = await r.arrayBuffer();
    $('play').textContent = `Loading ${Math.round(++done / (LAST_SAMPLE - FIRST_SAMPLE + 1) * 100)}%`;
  }));
}
async function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    bus = ctx.createGain(); clickBus = ctx.createGain();
    bus.connect(ctx.destination); clickBus.connect(ctx.destination);
    levels();
  }
  const resumed = ctx.resume();
  await Promise.all(Object.keys(files).map(async m => { buffers[m] ??= looped(await ctx.decodeAudioData(files[m].slice(0)), +m); }));
  await resumed;
}
// Find a loop of whole vibrations inside the steady tone and blend its seam, so that a
// note can last as long as it needs to: 3 seconds at 20 BPM, or a root held for a scale.
function looped(buffer, midi) {
  const sr = buffer.sampleRate, x = buffer.getChannelData(0), period = sr / (440 * 2 ** ((midi - 69) / 12));
  const from = Math.round(.25 * sr), room = buffer.length - .12 * sr - from;
  let best = { off: 1 };
  for (let n = Math.floor(room / period); n * period > room * .7; n--) {
    const off = Math.abs(n * period - Math.round(n * period));
    if (off < best.off) best = { off, len: Math.round(n * period) };
  }
  const to = from + best.len, blend = Math.round(.12 * sr);
  for (let i = 0; i < blend; i++) {
    const w = i / blend;
    x[to - blend + i] = (1 - w) * x[to - blend + i] + w * x[from - blend + i];
  }
  return { buffer, from: from / sr, to: to / sr };
}
function levels() {
  if (!ctx) return;
  bus.gain.setTargetAtTime(($('vol').value / 100) ** 2 * 3, ctx.currentTime, .02);
  clickBus.gain.setTargetAtTime(($('click').value / 100) ** 2, ctx.currentTime, .02);
}
function endVoice(v, t, fade) { v.gain.gain.setValueCurveAtTime(OUT, t, fade); v.src.stop(t + fade + .01); }
// A tongued note leaves a short gap before it instead, as at the start of a slur.
function note(midi, t, tongued) {
  if (voice?.midi === midi && !tongued) return; // the root is already sounding: hold it
  const src = ctx.createBufferSource(), gain = ctx.createGain(), rise = tongued ? .025 : XF, at = t - rise / 2;
  src.buffer = buffers[midi].buffer; src.loop = true; src.loopStart = buffers[midi].from; src.loopEnd = buffers[midi].to; src.playbackRate.value = rate();
  gain.gain.value = 0; gain.gain.setValueCurveAtTime(IN, at, rise);
  src.connect(gain).connect(bus); src.start(at, HEAD);
  if (voice) tongued ? endVoice(voice, at - .05, .035) : endVoice(voice, at, XF);
  const v = voice = { src, gain, midi };
  live.add(v); src.onended = () => live.delete(v);
}
const live = new Set();
// Which pitch to sound for a written note.
function sounding(scale, step) {
  const m = midiAt(scale, step);
  return { root: LOW + scale, below: m - 12, above: m + 12 }[$('tone').value] || m;
}
function tick(t, strong) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = strong ? 1760 : 1175;
  g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + .05);
  o.connect(g).connect(clickBus); o.start(t); o.stop(t + .06);
}

// ---- Transport ----
let playing = false, starting = false, timer, step, rep, nextT, queue = [];
function schedule() {
  // Background tabs only run timers about once a second, so look further ahead there.
  const ahead = document.hidden ? 1.6 : .15;
  if (nextT < ctx.currentTime - .1) nextT = ctx.currentTime + .1; // the machine slept
  while (playing && nextT < ctx.currentTime + ahead) {
    tick(nextT, step % 4 === 0);
    if (step >= 0) note(sounding(scale, step), nextT, cycle().slurs.length > 1 && cycle().slurs.includes(step) && $('tone').value !== 'root');
    queue.push({ t: nextT, scale, step });
    nextT += 60 / num('bpm');
    if (++step === 16) {
      step = 0; rep++;
      const n = +$('climb').value;
      if (n && rep >= n) { scale = nextScale(scale); rep = 0; }
    }
  }
}
function frame() {
  if (!playing) return;
  const now = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
  let e;
  while (queue.length && queue[0].t <= now) e = queue.shift();
  if (e) {
    if (e.scale !== shown) { shown = e.scale; lit = -1; render(); save(); }
    light(e.step);
    $('beat').textContent = e.step < 0 ? `Count-in ${e.step + 5}` : `Beat ${e.step + 1} of 16`;
  }
  requestAnimationFrame(frame);
}
async function start() {
  if (playing || starting || $('play').disabled) return;
  starting = true;
  try { await audio(); } catch { $('msg').textContent = 'The sound could not start. Reload the page and try again.'; starting = false; return; }
  starting = false; $('msg').textContent = '';
  playing = true; scale = shown; rep = 0; step = $('count').checked ? -4 : 0;
  queue = []; nextT = ctx.currentTime + .12;
  $('play').textContent = 'Stop';
  schedule(); timer = setInterval(schedule, 25); requestAnimationFrame(frame);
}
function silence() {
  const t = ctx.currentTime;
  for (const v of live) {
    v.gain.gain.cancelScheduledValues(0);
    v.gain.gain.setTargetAtTime(0, t, .02);
    try { v.src.stop(t + .12); } catch {}
  }
  voice = null;
}
function stop() {
  playing = false; clearInterval(timer); silence();
  scale = shown; light(-1);
  $('play').textContent = 'Start'; $('beat').textContent = '16 beats';
}
function pick(k) {
  if (playing) { silence(); queue = []; step = 0; rep = 0; nextT = Math.max(nextT, ctx.currentTime + .1); }
  scale = shown = k; lit = -1; render(); save();
}

// ---- Controls ----
$('keys').innerHTML = Array.from({ length: 12 }, (_, i) => `<button data-k="${i}"></button>`).join('');
$('keys').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
  let k = +b.dataset.k + 12 * Math.floor(shown / 12); // stay in this octave if the highest note allows
  while (k > lastScale() && k >= 12) k -= 12;
  if (k > lastScale()) { $('msg').textContent = `${title(k)} goes above your highest note.`; return; }
  $('msg').textContent = ''; pick(k);
});
$('octs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(shown % 12 + 12 * b.dataset.o); });
$('play').addEventListener('click', () => playing ? stop() : start());
for (const b of document.querySelectorAll('[data-f]')) b.addEventListener('click', () => {
  const el = $(b.dataset.f);
  el.value = Math.min(el.max, Math.max(el.min, num(el.id) + +b.dataset.d));
  changed(el.id);
});
function changed(f) {
  if (f === 'a4') for (const v of live) v.src.playbackRate.setTargetAtTime(rate(), ctx.currentTime, .02);
  if (f === 'vol' || f === 'click') levels();
  if (f === 'climb') { rep = 0; render(); }
  if (f === 'clef' || f === 'acc' || f === 'ahead') render();
  if (f === 'type' || f === 'cycle') { $('msg').textContent = ''; pick(Math.min(shown, lastScale())); }
  if (f === 'top') {
    $('msg').textContent = '';
    if (Math.max(scale, shown) > lastScale()) pick(Math.min(shown, lastScale())); else render();
  }
  save();
}
for (const f of FIELDS) $(f).addEventListener('input', () => changed(f));
for (const f of ['bpm', 'a4']) $(f).addEventListener('change', () => { // clamp when typing is done
  const el = $(f), v = parseFloat(el.value);
  el.value = isNaN(v) ? good[f] : Math.min(el.max, Math.max(el.min, v));
  changed(f);
});
document.addEventListener('keydown', e => {
  if (e.code !== 'Space' || e.repeat || /^(SELECT|BUTTON)$/.test(e.target.tagName) || e.target.type === 'checkbox') return;
  e.preventDefault(); playing ? stop() : start();
});
shown = scale;
let lastW = 0;
const ro = new ResizeObserver(() => { const w = $('cur').clientWidth; if (w !== lastW) { lastW = w; render(); } });
ro.observe($('cur'));
if (VF) document.fonts.load('30px Bravura').finally(render);
else $('msg').textContent = 'The notation could not load. The sound still works.';
render();
load().then(() => { $('play').disabled = false; $('play').textContent = 'Start'; },
  () => { $('play').textContent = 'No sound'; $('msg').textContent = 'The bassoon sounds could not load. Reload the page to try again.'; });
}
