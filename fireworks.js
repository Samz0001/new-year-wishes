/* Canvas fireworks + synthesised sound. No dependencies. */
class Fireworks {
  constructor(canvas, onFlash) {
    this.c = canvas; this.x = canvas.getContext('2d'); this.onFlash = onFlash;
    this.p = []; this.emitters = []; this.idle = 0; this.last = 0; this.running = false;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    new ResizeObserver(() => this.resize()).observe(canvas); this.resize();
  }
  resize() {
    const r = this.c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    this.w = r.width; this.h = r.height;
    this.c.width = Math.max(1, r.width * d); this.c.height = Math.max(1, r.height * d);
    this.x.setTransform(d, 0, 0, d, 0, 0);
  }
  start() {
    if (this.running) return;
    this.running = true; this.last = performance.now(); this.idle = 0;
    const loop = t => {
      const dt = Math.min((t - this.last) / 1000, .04); this.last = t;
      this.step(dt);
      if (!this.p.length && !this.emitters.length) this.idle += dt; else this.idle = 0;
      if (this.idle > .8) { this.x.clearRect(0, 0, this.w, this.h); this.running = false; return; }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  clear() { this.p = []; this.emitters = []; this.x.clearRect(0, 0, this.w, this.h); }

  step(dt) {
    const x = this.x;
    x.clearRect(0, 0, this.w, this.h);
    x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
    this.emitters = this.emitters.filter(e => { e.t += dt; e.fn(e.t, dt); if (e.t >= e.dur) { e.end && e.end(); return false; } return true; });
    const keep = [];
    for (const q of this.p) {
      q.age += dt;
      if (q.age < 0) { keep.push(q); continue; }
      q.px ??= q.x; q.py ??= q.y;
      let a = 1;
      if (q.hold && q.age < q.hold) {            // spark travelling to, then holding, a letter position
        const k = 1 - Math.pow(1 - Math.min(q.age / q.fly, 1), 4);
        q.x = q.sx + (q.tx - q.sx) * k; q.y = q.sy + (q.ty - q.sy) * k;
        a = k > .98 ? .72 + .28 * Math.sin(q.age * 11 + q.seed) : 1;
      } else {
        const d = Math.pow(q.drag, dt * 60);
        q.vx *= d; q.vy = q.vy * d + q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        const left = 1 - (q.age - (q.hold || 0)) / q.life;
        if (left <= 0) continue;
        a = Math.min(1, left * 1.6) * (left < .4 ? .55 + .45 * Math.random() : 1);
      }
      const lag = Math.min(1, dt * 13);          // the tail point chases the spark
      q.px += (q.x - q.px) * lag; q.py += (q.y - q.py) * lag;
      const mx = (q.px + q.x) / 2, my = (q.py + q.y) / 2;
      x.strokeStyle = q.color;
      x.globalAlpha = a * .3; x.lineWidth = q.size * .7; x.beginPath(); x.moveTo(q.px, q.py); x.lineTo(mx, my); x.stroke();
      x.globalAlpha = a; x.lineWidth = q.size; x.beginPath(); x.moveTo(mx, my); x.lineTo(q.x + .01, q.y); x.stroke();
      keep.push(q);
    }
    this.p = keep; x.globalAlpha = 1;
  }
  spark(x, y, vx, vy, color, o = {}) {
    this.p.push({ x, y, vx, vy, color, age: 0, life: 1.4, size: 2, drag: .97, g: 90, ...o });
  }
  peony(x, y, colors, power = 1) {
    this.start();
    const n = this.calm ? 40 : Math.round(130 * power), R = Math.min(this.w, this.h) * .95 * power;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = R * Math.sqrt(Math.random()) * (.85 + Math.random() * .3);
      this.spark(x, y, Math.cos(a) * s, Math.sin(a) * s, colors[i % colors.length], { life: 1.1 + Math.random() * .9, drag: .945 });
    }
    if (!this.calm && power > .5) this.onFlash(colors[0], x / this.w * 100, y / this.h * 100);
  }
  run(dur, fn) { this.start(); return new Promise(end => this.emitters.push({ t: 0, dur, fn, end })); }

  rocket(x0, y0, x1, y1, dur = .85) {
    return this.run(dur, t => {
      const k = 1 - Math.pow(1 - Math.min(t / dur, 1), 2), x = x0 + (x1 - x0) * k + Math.sin(t * 22) * 2, y = y0 + (y1 - y0) * k;
      for (let i = 0; i < 4; i++) this.spark(x, y, (Math.random() - .5) * 40, 60 + Math.random() * 90, i % 2 ? '#fff3c4' : '#ff9d2e', { life: .45, size: 1.8 });
    });
  }
  /* Sparks fly out and settle into the shape of the text. */
  async text(str, cx, cy, maxW, maxH, colors, hold = 3.2) {
    const { pts, step, w, h } = await textPoints(str, maxW, maxH, 1500);
    this.start();
    for (const [x, y] of pts) {
      const j = () => (Math.random() - .5) * step * .5, tx = cx - w / 2 + x + j(), ty = cy - h / 2 + y + j();
      this.p.push({ x: cx, y: cy, sx: this.calm ? tx : cx, sy: this.calm ? ty : cy, tx, ty, age: -Math.random() * .12, fly: .7 + Math.random() * .5,
        hold: hold + Math.random() * .5, seed: Math.random() * 6, life: 1.1 + Math.random() * .6, vx: (Math.random() - .5) * 46, vy: Math.random() * -20,
        g: 85, drag: .985, size: Math.min(step * .82, 4), color: colors[Math.floor((x / w) * colors.length) % colors.length] });
    }
  }
}

/* Points that fill the shape of `str`, fitted to maxW x maxH. */
async function textPoints(str, maxW, maxH, dots) {
  try { await Promise.all([document.fonts.load('80px Shrikhand', str), document.fonts.load('700 80px Mukta', str)]); } catch {}
  const words = str.trim().split(/\s+/);
  let lines = [str.trim()];
  if (words.length > 1 && str.length > 8) {
    let best = 1, diff = 1e9;
    for (let i = 1; i < words.length; i++) {
      const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
      if (d < diff) { diff = d; best = i; }
    }
    lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
  }
  const o = document.createElement('canvas'), g = o.getContext('2d', { willReadFrequently: true });
  const font = s => `${s}px Shrikhand, Mukta, sans-serif`;
  g.font = font(100);
  const wide = Math.max(...lines.map(l => g.measureText(l).width));
  const size = Math.min(100 * maxW / wide, maxH / (lines.length * 1.05), 210);
  o.width = Math.ceil(wide * size / 100 + 24); o.height = Math.ceil(size * 1.05 * lines.length + size * .5);
  g.font = font(size); g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, o.width / 2, o.height / 2 + (i - (lines.length - 1) / 2) * size * 1.05));
  const d = g.getImageData(0, 0, o.width, o.height).data;
  let ink = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) ink++;
  const step = Math.max(2.6, Math.sqrt(ink / dots)), pts = [];
  for (let y = 0; y < o.height; y += step) for (let x = 0; x < o.width; x += step)
    if (d[(Math.floor(y) * o.width + Math.floor(x)) * 4 + 3] > 128) pts.push([x, y]);
  return { pts, step, w: o.width, h: o.height };
}

/* The owner's name written in stars. Changing it makes the stars travel to their new places. */
class NameStars {
  constructor(canvas) {
    this.c = canvas; this.x = canvas.getContext('2d'); this.p = []; this.job = 0; this.last = 0;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loop = t => { if (t - this.last > 30) { this.draw(t); this.last = t; } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  async set(str, cx, cy, maxW, maxH) {
    const job = ++this.job, b = this.c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    const { pts, step, w, h } = str ? await textPoints(str, maxW, maxH, 1100) : { pts: [], step: 3, w: 0, h: 0 };
    if (job !== this.job) return;
    if (this.c.width !== Math.round(b.width * d) || this.c.height !== Math.round(b.height * d)) { this.c.width = Math.round(b.width * d); this.c.height = Math.round(b.height * d); }
    this.d = d; this.size = Math.min(step * .42, 2.2);
    for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
    const jit = () => (Math.random() - .5) * step * .3;
    this.p = pts.map(([x, y], i) => {
      const o = this.p[i] || { x: Math.random() * b.width, y: Math.random() * b.height * .7, s: Math.random() * 6.28, k: .5 + Math.random() };
      return { ...o, tx: cx - w / 2 + x + jit(), ty: cy - h / 2 + y + jit() };
    });
    if (this.calm) this.p.forEach(o => { o.x = o.tx; o.y = o.ty; });
  }
  draw(t) {
    const x = this.x; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.c.width, this.c.height);
    if (!this.p.length) return;
    x.scale(this.d, this.d); x.fillStyle = '#fff3cf';
    for (const o of this.p) {
      o.x += (o.tx - o.x) * .09; o.y += (o.ty - o.y) * .09;
      const tw = this.calm ? .9 : .78 + .22 * Math.sin(t / 420 * o.k + o.s), r = this.size * (.75 + .3 * tw * o.k);
      x.globalAlpha = tw; x.beginPath(); x.arc(o.x, o.y, r, 0, 6.283); x.fill();
      if (o.k > 1.46 && tw > .86) { x.globalAlpha = (tw - .86) * 6; x.fillRect(o.x - r * 4, o.y - .4, r * 8, .8); x.fillRect(o.x - .4, o.y - r * 4, .8, r * 8); }
    }
    x.globalAlpha = 1;
  }
}

const sound = {
  on: true, ctx: null,
  wake() {
    if (!this.on) return null;
    this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },
  noise(type, freq, dur, vol, shape) {
    const c = this.wake(); if (!c) return;
    const b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * shape(i / d.length);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = type; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f).connect(g).connect(c.destination); s.start();
  },
  fizz(dur) { this.noise('highpass', 3200, dur, .09, k => (Math.random() < .3 ? 1 : .25) * Math.min(1, k * 8) * (1 - k * .5)); },
  boom() {
    this.noise('lowpass', 210, 1.3, 1.1, k => Math.pow(1 - k, 5));
    this.noise('highpass', 2500, 1.6, .12, k => (Math.random() < .03 ? 1 : 0) * (1 - k));
  },
  whistle(dur) {
    const c = this.wake(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.frequency.setValueAtTime(600, t); o.frequency.exponentialRampToValueAtTime(2300, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05, t + .1); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(); o.stop(t + dur);
  },
};
