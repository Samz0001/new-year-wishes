const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const wait = ms => new Promise(r => setTimeout(r, ms));
const now = new Date();
const YEAR = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();

/* Every box opens at the same moment: midnight in India as 31 Dec ends.
   This only drives the countdown and wording. The database holds the real lock. */
const OPENS = Date.UTC(YEAR - 1, 11, 31, 18, 30);
const isOpen = () => Date.now() >= OPENS;

/* ---------- the three crackers ---------- */
const CRACKERS = {
  rocket: { name: 'Rocket', note: 'Shoots up, then bursts', colors: ['#ffc53d', '#ff5a4a', '#fff1c9'],
    art: `<path d="M50 62v36" stroke="#101a44" stroke-width="3"/><path d="M36 58l-9 13h12zM64 58l9 13H61z" fill="#0c8f88"/><rect x="36" y="26" width="28" height="40" fill="#fff1cf"/><path d="M36 34l28 10v9L36 43zM36 52l28 10v4H42l-6-4z" fill="#101a44"/><path d="M50 2l18 25H32z" fill="#101a44"/>` },
  anar: { name: 'Anar', note: 'A fountain of sparks', colors: ['#ff86b0', '#ffd45e', '#8ff0e0'],
    art: `<g stroke="#ffd45e" stroke-width="3.500" stroke-linecap="round" fill="none"><path d="M50 42V6M44 43Q38 20 24 12M56 43q6-23 20-31M40 46Q28 32 12 34M60 46q12-14 28-12"/></g><path d="M50 46l28 50H22z" fill="#fff1cf"/><path d="M41 62h18l6 11H35zM29 84h42l3 5H26z" fill="#d8291c"/>` },
  chakri: { name: 'Chakri', note: 'Spins, throws colour', colors: ['#76b7ff', '#ff86b0', '#ffe27a'],
    art: `<g fill="#d8291c"><path d="M50 4l9 14-16 3zM96 50l-14 9-3-16zM50 96l-9-14 16-3zM4 50l14-9 3 16z"/></g><circle cx="50" cy="50" r="31" fill="#fff1cf"/><path d="M50 50c0-6 9-5 9 2 0 10-17 11-19-1-2-15 20-20 27-6 7 18-12 33-28 25" fill="none" stroke="#101a44" stroke-width="5" stroke-linecap="round"/>` },
};
/* ---------- box designs: "colour-symbol", chosen by the owner ---------- */
const COLOURS = { red: 'Red', teal: 'Teal', pink: 'Pink', blue: 'Blue', purple: 'Purple' };
const SYMBOLS = {
  rocket: ['Rocket', CRACKERS.rocket.art], anar: ['Anar', CRACKERS.anar.art], chakri: ['Chakri', CRACKERS.chakri.art],
  clock: ['Midnight', `<circle cx="50" cy="50" r="42" fill="#101a44"/><circle cx="50" cy="50" r="34" fill="#fff1cf"/><g stroke="#101a44" stroke-width="4" stroke-linecap="round"><path d="M50 21v4M50 75v4M21 50h4M75 50h4"/><path d="M46.500 51V34" stroke-width="6"/><path d="M53 51V28"/></g><circle cx="50" cy="51" r="5.500" fill="#d8291c"/>`],
  heart: ['Heart', `<path d="M50 92C18 68 6 52 6 33 6 18 17 9 29 9c9 0 17 5 21 13C54 14 62 9 71 9c12 0 23 9 23 24 0 19-12 35-44 59z" fill="#fff1cf"/><path d="M50 78C27 60 18 48 18 34c0-8 5-13 12-13 9 0 16 7 20 16 4-9 11-16 20-16 7 0 12 5 12 13 0 14-9 26-32 44z" fill="#d8291c"/>`],
};
const parts = design => { const [c, y] = (design || '').split('-'); return [COLOURS[c] ? c : 'red', SYMBOLS[y] ? y : 'rocket']; };
const designPicker = design => {
  const [c, y] = parts(design);
  return `<fieldset><legend>Colour</legend><div class="swatches">
      ${Object.entries(COLOURS).map(([id, n]) => `<label class="swatch c-${id}"><input type="radio" name="colour" value="${id}" aria-label="${n}" ${id === c ? 'checked' : ''}></label>`).join('')}
    </div></fieldset>
    <fieldset><legend>Symbol</legend><div class="swatches">
      ${Object.entries(SYMBOLS).map(([id, [n, art]]) => `<label class="swatch symbol"><input type="radio" name="symbol" value="${id}" aria-label="${n}" ${id === y ? 'checked' : ''}><svg viewBox="0 0 100 100" aria-hidden="true">${art}</svg></label>`).join('')}
    </div></fieldset>`;
};
const picked = form => `${form.colour.value}-${form.symbol.value}`;
const STARTERS = [
  ['Warm', `May ${YEAR} be kind to you. Thank you for being in my corner this year.`],
  ['Funny', `Same friends, same jokes, new calendar. Happy ${YEAR}! You still owe me chai.`],
  ['Miss you', `It has been too long. ${YEAR} is the year we actually make that plan.`],
  ['Hindi', `नया साल मुबारक हो! ${YEAR} में खूब हँसना, खूब घूमना, और मिलते रहना।`],
];

/* ---------- stage ---------- */
const stage = $('#stage'), panel = $('#panel'), boxwrap = $('#boxwrap'), letter = $('#letter'), glow = $('#glow');
const fw = new Fireworks($('#sky'), (color, x, y) => {
  glow.style.background = `radial-gradient(circle at ${x}% ${y}%, ${color}, transparent 62%)`;
  glow.animate([{ opacity: .42 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' });
});
let nav = 0;            // increments on navigation, so a slow reply can't replace a newer page
let show = 0;           // increments to cancel a running show

(function buildSkyline() {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let out = '';
  for (const [fill, base, vary, win] of [['#1a2860', 95, 95, 0], ['#0b1233', 50, 75, 1]]) {
    for (let x = -10; x < 1210;) {
      const w = 48 + r() * 72, h = base + r() * vary, y = 260 - h;
      out += `<rect x="${x}" y="${y}" width="${w + 1}" height="${h}" fill="${fill}"/>`;
      if (r() > .5) out += `<path d="M${x + 9} ${y}v-9h3v-13h17v13h3v9z" fill="${fill}"/>`;
      else if (r() > .4) out += `<path d="M${x + w - 15} ${y}v-28m-8 6h16m-13 6h10" stroke="${fill}" stroke-width="2"/>`;
      if (win) for (let i = x + 9; i < x + w - 12; i += 15) for (let j = y + 12; j < 245; j += 20)
        if (r() > .68) out += `<rect x="${i}" y="${j}" width="7" height="9" fill="#ffb51f" opacity="${.35 + r() * .5}"/>`;
      x += w;
    }
  }
  $('#skyline').innerHTML = out;
})();

(function decorate() {
  $('#brand').textContent = `Happy New Year ${YEAR}`;
  const r = Math.random;
  $('#stars').innerHTML = Array.from({ length: 70 }, () => `<i style="left:${r() * 100}%;top:${r() * 100}%;--s:${1 + r() * 2}px;animation-delay:${-r() * 5}s"></i>`).join('');
  const hues = ['#ffb51f', '#ff5a4a', '#8ff0e0', '#ff86b0'];
  let out = '';
  for (const [x0, x1, y, sag] of [[-20, 420, 20, 62], [420, 800, 20, 56], [800, 1220, 20, 62]]) {
    out += `<path d="M${x0} ${y}Q${(x0 + x1) / 2} ${y + sag * 2} ${x1} ${y}"/>`;
    for (let i = 1; i < 11; i++) {
      const k = i / 11;
      out += `<circle cx="${x0 + (x1 - x0) * k}" cy="${y + 4 * sag * k * (1 - k) + 7}" r="5.5" fill="${hues[i % 4]}" style="color:${hues[i % 4]};animation-delay:${-(i % 4) * .6}s"/>`;
    }
  }
  $('#lights').innerHTML = out;
})();

/* Quiet, far-off fireworks while nobody is lighting a box. */
setInterval(() => {
  if (fw.calm || document.hidden || boxwrap.classList.contains('lit') || document.body.dataset.view === 'open') return;
  const side = Math.random() < .5 ? .06 + Math.random() * .22 : .72 + Math.random() * .22;
  fw.peony(fw.w * side, fw.h * (.2 + Math.random() * .22), Object.values(CRACKERS)[Math.floor(Math.random() * 3)].colors, .34);
}, 1700);

function drawBox({ to, from, design }, hint) {
  const [colour, symbol] = parts(design);
  boxwrap.className = 'boxwrap';
  boxwrap.innerHTML = `
    <button class="box c-${colour}" type="button">
      <svg class="fuse" viewBox="0 0 120 70" aria-hidden="true"><path d="M60 70C60 40 92 52 86 30S56 22 66 4"/><circle r="5"/></svg>
      <span class="label">
        <span class="rays"></span>
        <span class="top"><span>Happy New Year</span><b>${YEAR}</b></span>
        <svg class="art" viewBox="0 0 100 100" aria-hidden="true">${SYMBOLS[symbol][1]}</svg>
        <span class="name"><span>${esc(to || 'Your name')}</span></span>
        <span class="from">${from === null ? 'Messages go here' : 'From ' + esc(from || 'you')}</span>
      </span>
      <span class="striker"></span>
    </button>
    <p class="hint">${hint}</p>`;
  fitName();
}
function fitName() {
  const n = boxwrap.querySelector('.name'), t = n && n.firstElementChild;
  if (!t) return;
  t.style.fontSize = '';
  const room = n.clientWidth * .88, size = parseFloat(getComputedStyle(t).fontSize);
  if (t.offsetWidth > room) t.style.fontSize = size * room / t.offsetWidth + 'px';
}
document.fonts.ready.then(fitName);
addEventListener('resize', fitName);

async function burnFuse(ms) {
  const path = boxwrap.querySelector('.fuse path'), dot = boxwrap.querySelector('.fuse circle'), len = path.getTotalLength();
  sound.fizz(ms / 1000 + .2);
  boxwrap.classList.add('lit');
  const t0 = performance.now();
  await new Promise(done => (function f(t) {
    const k = Math.max(0, Math.min((t - t0) / ms, 1)), at = path.getPointAtLength(len * (1 - k));
    path.style.strokeDasharray = `${len * (1 - k)} ${len}`;
    dot.setAttribute('cx', at.x); dot.setAttribute('cy', at.y); dot.setAttribute('r', 4 + Math.random() * 4);
    k < 1 ? requestAnimationFrame(f) : done();
  })(t0));
}

/* Runs the whole show. Resolves false if another view took over meanwhile. */
async function fire(wish, full) {
  const id = ++show, live = () => id === show, k = CRACKERS[wish.cracker] || CRACKERS.rocket;
  fw.clear();
  await burnFuse(fw.calm ? 300 : 1300);
  if (!live()) return false;
  const s = stage.getBoundingClientRect(), b = boxwrap.querySelector('.box').getBoundingClientRect();
  const x0 = b.left - s.left + b.width / 2, y0 = b.top - s.top, cx = s.width / 2, cy = s.height * (full ? .29 : .27);
  boxwrap.classList.add('gone');
  if (!fw.calm) {
    if (wish.cracker === 'anar') { sound.fizz(2.2); await fw.fountain(x0, y0 + 20, k.colors); }
    else if (wish.cracker === 'chakri') { sound.whistle(.4); await fw.rocket(x0, y0, cx, cy, .45); sound.fizz(2); await fw.wheel(cx, cy, k.colors); }
    else { sound.whistle(.85); await fw.rocket(x0, y0, cx, cy); }
    if (!live()) return false;
  }
  sound.boom(); fw.peony(cx, cy, k.colors);
  const w = Math.min(s.width * .86, 860), h = s.height * (full ? .3 : .27);
  fw.text(wish.to || 'Your name', cx, cy, w, h, k.colors);
  await wait(fw.calm ? 600 : 3300);
  if (!live()) return false;
  if (full) (async () => {                       // the encore plays behind the letter
    await wait(1100); if (!live()) return;
    sound.boom(); fw.peony(cx, cy, k.colors, .8); fw.text(`Happy ${YEAR}`, cx, cy, w * .85, h, k.colors, 5);
    if (fw.calm) return;
    await wait(6200);
    for (let i = 0; i < 7 && live(); i++) {
      const c = Object.values(CRACKERS)[i % 3].colors;
      sound.boom(); fw.peony(s.width * (.15 + Math.random() * .7), s.height * (.12 + Math.random() * .25), c, .7);
      await wait(700 + Math.random() * 900);
    }
  })();
  return true;
}

/* ---------- views ---------- */
function setView(v) {
  show++; fw.clear(); letter.hidden = true; letter.innerHTML = ''; $('#big').hidden = true;
  document.body.dataset.view = v; scrollTo(0, 0);
}

/* Pages are single path segments: /shyam, /me, /open-shyam, /w-<id>.
   Opened as a local file they fall back to #/shyam. */
const LOCAL = location.protocol === 'file:';
const ROOT = LOCAL ? location.href.split('#')[0] + '#/' : location.origin + '/';
const shown = ROOT.replace(/^https?:\/\//, '').replace(/^file:.*/, 'your-site/');
const linkTo = page => ROOT + page;
const go = page => { history.pushState(null, '', linkTo(page)); route(); };
const RESERVED = /^(me|open|index|api|w-.*|open-.*)$/;
const slugify = s => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);

function testFire(d, redraw) {
  boxwrap.querySelector('.box').onclick = async e => {
    if (boxwrap.classList.contains('lit')) return;
    e.currentTarget.blur();
    if (await fire(d, false)) redraw();
  };
}
/* Submits once at a time and reports failures next to the button. */
function onSubmit(form, work) {
  const err = form.querySelector('.error'), btn = form.querySelector('.primary');
  form.onsubmit = async e => {
    e.preventDefault(); err.textContent = ''; btn.disabled = true;
    try {
      const bad = await work();
      if (bad) { err.textContent = bad[1]; const f = form[bad[0]]; if (f) { f.setAttribute('aria-invalid', 'true'); f.focus(); } }
    } catch { err.textContent = 'That didn’t work. Check your connection and try again.'; }
    btn.disabled = false;
  };
}

/* Home: get your own link */
let nameHint = '';
function home() {
  setView('compose');
  const d = { to: nameHint, from: null, design: 'red-rocket', cracker: 'rocket' }, me = store.me();
  const redraw = () => { drawBox(d, 'Tap the box to see your name go up'); testFire(d, redraw); };
  panel.innerHTML = `<form novalidate>
    <h1>Design your box. Open it at midnight.</h1>
    <p class="lead">Friends leave New Year messages in it. It stays sealed until 12:00 on 31 December, then every message goes off with your name in the sky.</p>
    <label>Your name<input name="who" maxlength="18" autocomplete="given-name" value="${esc(d.to)}"></label>
    <label>Your link<div class="slug"><span>${esc(shown)}</span><input name="slug" maxlength="24" autocomplete="off" autocapitalize="none" spellcheck="false" value="${slugify(d.to)}"></div></label>
    ${designPicker(d.design)}
    <p class="error" role="alert"></p>
    <button class="primary">Make my box</button>
    <ol class="steps"><li>Design your box</li><li>Share the link with friends</li><li>Open every message at 12:00</li></ol>
    <a class="quiet" href="${me ? '/me' : '/open'}">${me ? `Go to ${esc(me.name)}’s box` : 'I have an access code'}</a></form>`;
  redraw();
  const form = panel.querySelector('form'); let own = false;
  form.oninput = e => {
    e.target.removeAttribute('aria-invalid'); form.querySelector('.error').textContent = '';
    if (e.target.name === 'slug') { own = !!e.target.value; return; }
    d.design = picked(form); d.cracker = CRACKERS[form.symbol.value] ? form.symbol.value : 'rocket';
    d.to = form.who.value; if (!own) form.slug.value = slugify(d.to);
    show++; fw.clear(); redraw();
  };
  onSubmit(form, async () => {
    const name = form.who.value.trim(), slug = form.slug.value = slugify(form.slug.value);
    if (!name) return ['who', 'Add your name.'];
    if (slug.length < 2) return ['slug', 'Type a link name in English letters, like shyam.'];
    if (RESERVED.test(slug) || !await store.createPage({ slug, name, design: picked(form) })) return ['slug', `“${slug}” is taken. Try ${slug.slice(0, 18)}-${YEAR}.`];
    go('me');
  });
}

/* /shyam: leave a message in someone's box */
let replyFrom;
function compose(page) {
  setView('compose');
  const me = store.me(), mine = me?.slug === page.slug;
  const d = { to: page.name, from: replyFrom ?? (mine ? '' : me?.name ?? ''), message: '', cracker: 'anar', design: page.design };
  replyFrom = undefined;
  const redraw = () => { drawBox(d, 'Tap the box for a test fire'); testFire(d, redraw); };
  panel.innerHTML = `<form novalidate>
    <h1>Write a message for ${esc(page.name)}</h1>
    <p class="lead">${isOpen() ? `Only ${esc(page.name)} can light it and read it.` : `It stays sealed until midnight on 31 December. Only ${esc(page.name)} can open it.`}</p>
    <label>Your name<input name="from" maxlength="18" autocomplete="given-name" value="${esc(d.from)}"></label>
    <fieldset><legend>It opens with a</legend><div class="picks">
      ${Object.entries(CRACKERS).map(([id, c]) => `<label class="pick ${id}"><input type="radio" name="cracker" value="${id}" ${id === d.cracker ? 'checked' : ''}><svg viewBox="0 0 100 100" aria-hidden="true">${c.art}</svg><b>${c.name}</b><small>${c.note}</small></label>`).join('')}
    </div></fieldset>
    <label>Your message<textarea name="message" maxlength="280" rows="4">${esc(d.message)}</textarea></label>
    <div class="starters"><span>Need a start?</span>${STARTERS.map(([n], i) => `<button type="button" data-i="${i}">${n}</button>`).join('')}</div>
    <p class="error" role="alert"></p>
    <button class="primary">Drop it in the box</button>
    ${mine ? '<a class="quiet" href="/me">This is your box. Go to it</a>' : ''}
  </form>`;
  redraw();
  const form = panel.querySelector('form'), err = panel.querySelector('.error');
  form.oninput = e => {
    d[e.target.name] = e.target.value; err.textContent = ''; e.target.removeAttribute('aria-invalid');
    if (e.target.name !== 'message') { show++; fw.clear(); redraw(); }
  };
  panel.querySelector('.starters').onclick = e => {
    if (e.target.dataset.i) { d.message = form.message.value = STARTERS[e.target.dataset.i][1]; err.textContent = ''; form.message.removeAttribute('aria-invalid'); form.message.focus(); }
  };
  onSubmit(form, async () => {
    const c = { to: d.to.trim(), from: d.from.trim(), message: d.message.trim(), cracker: d.cracker };
    if (!c.from) return ['from', 'Add your name so they know who it’s from.'];
    if (!c.message) return ['message', 'Write a message, or pick a starter.'];
    delivered({ ...await store.createWish({ ...c, toPage: page.slug }), design: page.design });
  });
}

function shareButtons(url, text) {
  return `<div class="link"><input readonly aria-label="Link" value="${esc(url)}"><button type="button" class="copy">Copy</button></div>
    <a class="primary" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text + '\n' + url)}">Share on WhatsApp</a>`;
}
function wireCopy() {
  const b = panel.querySelector('.copy');
  b.onclick = async () => {
    const i = panel.querySelector('.link input'); i.select();
    try { await navigator.clipboard.writeText(i.value); } catch { document.execCommand('copy'); }
    b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy', 1800);
  };
}

function delivered(w) {
  setView('packed'); drawBox(w, isOpen() ? 'Ready to light' : 'Sealed until midnight, 31 December'); boxwrap.querySelector('.box').disabled = true;
  const me = store.me(); if (!me) nameHint = w.from;
  panel.innerHTML = `<div><h1>It’s in ${esc(w.to)}’s box</h1>
    <p class="lead">${isOpen() ? 'They can light it now.' : 'They’ll light it when the clock hits 12.'}${me ? '' : ' Now design your own box and get messages too.'}</p>
    <a class="primary" href="${me ? '/me' : '/'}">${me ? 'Go to your box' : 'Design my box'}</a>
    <a class="quiet" href="/${w.toPage}">Send ${esc(w.to)} another</a></div>`;
}

async function openWish(id) {
  const n = ++nav, box = await store.received(); if (n !== nav) return;
  const w = box?.wishes.find(w => w.id === id); if (!w) return missing();
  if (!w.message) return mine();
  setView('open'); drawBox(w, 'Tap to light the fuse'); panel.innerHTML = '';
  boxwrap.querySelector('.box').onclick = async () => {
    if (boxwrap.classList.contains('lit') || !await fire(w, true)) return;
    store.markOpened(id).catch(() => {});
    letter.innerHTML = `<p class="dear">${esc(w.to)},</p><p class="msg">${esc(w.message)}</p><p class="sign">${esc(w.from)}</p>
      <div class="acts">${w.fromPage ? `<button class="primary back" type="button">Send one back to ${esc(w.from)}</button>` : ''}
      <button class="second again" type="button">Light it again</button><a class="quiet" href="/me">Back to your box</a></div>`;
    letter.hidden = false;
    const back = letter.querySelector('.back');
    if (back) back.onclick = () => { replyFrom = w.to; go(w.fromPage); };
    letter.querySelector('.again').onclick = () => openWish(id);
    $('#live').textContent = `${w.to}, ${w.message} From ${w.from}`;
  };
}

/* Your wishes, your link, your code */
async function mine() {
  const me = store.me(); if (!me) return unlock('');
  const at = ++nav, box = await store.received(); if (at !== nav) return;
  if (!box) { store.lock(); return unlock(me.slug); }
  const list = box.wishes, n = list.length, ready = box.open, first = list.find(w => !w.opened) || list[0];
  setView('sky');
  $('#big').hidden = ready;
  if (!ready && isOpen()) setTimeout(() => { if (at === nav) mine().catch(() => {}); }, 4000);   // this clock runs ahead of the server
  if (first && ready) {
    drawBox(first, first.opened ? 'Tap to light it again' : 'Tap to open');
    boxwrap.querySelector('.box').onclick = () => go('w-' + first.id);
  } else {
    const d = { to: me.name, from: null, cracker: 'rocket', design: box.design }, redraw = () => { drawBox(d, ready ? 'Waiting for the first message' : 'Sealed until midnight'); testFire(d, redraw); };
    redraw();
  }
  panel.innerHTML = `<div><h1>${n ? `${n} ${n === 1 ? 'message' : 'messages'} in your box, ${esc(me.name)}` : `${esc(me.name)}, your box is ready`}</h1>
    ${n ? `<ul class="list">${list.map(w => `<li><a class="${w.cracker}" ${ready ? `href="/w-${w.id}"` : ''}><svg viewBox="0 0 100 100" aria-hidden="true">${CRACKERS[w.cracker].art}</svg><b>${esc(w.from)}</b><span>${!ready ? 'Sealed' : w.opened ? 'Opened' : 'Not lit yet'}</span></a></li>`).join('')}</ul>` : ''}
    <p class="lead">Send this to friends or put it on your status. They can only write a message. Only you can open the box.</p>
    ${shareButtons(linkTo(me.slug), 'Write me a New Year message. My box opens at midnight on 31 December:')}
    <div class="code"><b>${me.code}</b><span>Your access code. Save it: you need it to open your box on another phone. Don’t share it.</span></div>
    <details><summary>Change the design</summary><form class="redesign">${designPicker(box.design)}<p class="error" role="alert"></p></form></details>
    <button class="quiet lock" type="button">Lock on this device</button></div>`;
  wireCopy();
  const re = panel.querySelector('.redesign');
  re.onsubmit = e => e.preventDefault();
  re.onchange = async () => {
    const design = picked(re), b = boxwrap.querySelector('.box'), [c, y] = parts(design);
    if (b) { b.className = `box c-${c}`; b.querySelector('.art').innerHTML = SYMBOLS[y][1]; }
    try { await store.setDesign(design); re.querySelector('.error').textContent = ''; }
    catch { re.querySelector('.error').textContent = 'That didn’t save. Check your connection and pick it again.'; }
  };
  panel.querySelector('.lock').onclick = () => { const s = me.slug; store.lock(); go('open-' + s); };
}

async function unlock(slug) {
  const n = ++nav, p = slug && await store.getPage(slug); if (n !== nav) return;
  setView('compose');
  drawBox({ to: p ? p.name : 'Locked', from: null, design: p ? p.design : 'purple-clock' }, 'Enter your access code'); boxwrap.querySelector('.box').disabled = true;
  panel.innerHTML = `<form novalidate><h1>Go to your box</h1>
    <p class="lead">Use the access code you got when you made your box.</p>
    <label>Your link name<div class="slug"><span>${esc(shown)}</span><input name="slug" maxlength="24" autocapitalize="none" autocomplete="username" spellcheck="false" value="${esc(slug)}"></div></label>
    <label>Access code<input name="code" maxlength="8" autocapitalize="characters" autocomplete="off" spellcheck="false"></label>
    <p class="error" role="alert"></p>
    <button class="primary">Go to my box</button>
    <a class="quiet" href="/">I don’t have a box yet</a></form>`;
  const form = panel.querySelector('form');
  form.oninput = e => { e.target.removeAttribute('aria-invalid'); form.querySelector('.error').textContent = ''; };
  onSubmit(form, async () => {
    if (!await store.unlock(slugify(form.slug.value), form.code.value)) return ['code', 'That link name and code don’t match. Check both and try again.'];
    go('me');
  });
}

function missing() {
  setView('packed'); boxwrap.innerHTML = '';
  panel.innerHTML = `<div><h1>Nothing here yet</h1><p class="lead">The link may be cut short, or this message belongs to a box you haven’t unlocked.</p><a class="primary" href="/">Design your own box</a><a class="quiet" href="/open">I have an access code</a></div>`;
}

function offline() {
  setView('packed'); boxwrap.innerHTML = '';
  panel.innerHTML = `<div><h1>Can’t reach the box</h1><p class="lead">Check your internet connection and try again.</p><button class="primary" type="button">Try again</button></div>`;
  panel.querySelector('.primary').onclick = route;
}

async function route() {
  try { await render(); } catch (e) { console.error(e); offline(); }
}
async function render() {
  const n = ++nav;
  if (!panel.innerHTML) panel.innerHTML = '<p class="lead">Loading…</p>';
  let page = LOCAL ? location.hash.slice(2) : location.pathname.slice(1);
  try { page = decodeURIComponent(page).toLowerCase().replace(/\/$/, ''); } catch { return missing(); }
  if (!page || page === 'index.html') return home();
  if (page === 'me') return mine();
  if (page === 'open') return unlock('');
  if (page.startsWith('open-')) return unlock(page.slice(5));
  if (page.startsWith('w-')) return openWish(page.slice(2));
  const p = await store.getPage(page); if (n !== nav) return;
  p ? compose(p) : missing();
}
addEventListener('popstate', route);
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="/"]');
  if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); go(a.getAttribute('href').slice(1)); }
});

$('#sound').onclick = e => {
  sound.on = !sound.on; if (!sound.on && sound.ctx) sound.ctx.suspend();
  e.target.textContent = sound.on ? 'Sound on' : 'Sound off'; e.target.setAttribute('aria-pressed', sound.on);
};
let wasOpen = isOpen();
(function tick() {
  const s = Math.max(0, Math.ceil((OPENS - Date.now()) / 1000)), p = n => String(n).padStart(2, '0');
  const t = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
  $('#count').textContent = s ? `${t[0] ? t[0] + 'd ' : ''}${t.slice(1).map(p).join(':')} left` : 'It’s here';
  $('#big').innerHTML = t.map((n, i) => `<span><b>${p(n)}</b>${['days', 'hours', 'min', 'sec'][i]}</span>`).join('');
  if (!wasOpen && isOpen()) { wasOpen = true; if (document.body.dataset.view === 'sky') route(); }   // the box unseals on the stroke
  if (s) setTimeout(tick, 1000 - Date.now() % 1000);
})();
route();
