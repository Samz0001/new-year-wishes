const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const wait = ms => new Promise(r => setTimeout(r, ms));
const now = new Date();
const YEAR = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();

/* Every sky opens at the same moment: midnight in India as 31 Dec ends.
   This only drives the countdown and wording. The database holds the real lock. */
const OPENS = Date.UTC(YEAR - 1, 11, 31, 18, 30);
const isOpen = () => Date.now() >= OPENS;

const STARTERS = [
  ['Warm', `May ${YEAR} be kind to you. Thank you for being in my corner this year.`],
  ['Funny', `Same friends, same jokes, new calendar. Happy ${YEAR}! You still owe me chai.`],
  ['Miss you', `It has been too long. ${YEAR} is the year we actually make that plan.`],
  ['Hindi', `नया साल मुबारक हो! ${YEAR} में खूब हँसना, खूब घूमना, और मिलते रहना।`],
];

/* ---------- the sky ---------- */
const stage = $('#stage'), panel = $('#panel'), lights = $('#lights'), letter = $('#letter'), glow = $('#glow'), hint = $('#hint'), big = $('#big');
const fw = new Fireworks($('#sky'), (color, x, y) => {
  glow.style.background = `radial-gradient(circle at ${x}% ${y}%, ${color}, transparent 62%)`;
  glow.animate([{ opacity: .42 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' });
});
const stars = new NameStars($('#name'));
let nav = 0;            // increments on navigation, so a slow reply can't replace a newer page
let show = 0;           // increments to cancel a running show
let scene = {};         // what the sky is showing now; laid out again on resize

$('#stars').innerHTML = Array.from({ length: 90 }, () => `<i style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;--s:${1 + Math.random() * 2}px;animation-delay:${-Math.random() * 5}s"></i>`).join('');
$('#brand').textContent = `Happy New Year ${YEAR}`;

let dressed = '';
function dress(design) {
  const [sky, place] = parts(design), key = sky + place;
  if (key === dressed) return;
  stage.className = 'stage ' + sky;
  $('#fx').innerHTML = FX[sky]; $('#place').innerHTML = PLACES[place][1];
  if (dressed && !fw.calm) for (const el of [$('#fx'), $('#place')]) el.animate([{ opacity: 0, translate: el.id === 'place' ? '0 40px' : '0' }, { opacity: 1, translate: '0' }], { duration: 600, easing: 'cubic-bezier(.2,.8,.3,1)' });
  dressed = key;
}

const lightHtml = (l, tag = 'button') => `<${tag} class="light" ${tag === 'button' ? 'type="button"' : ''} style="--c:${hues(l.colour)[0]};--d:${-(l.seed * 6).toFixed(2)}s">
  <span class="bob">${shapeSvg(scene.shape)}</span>${l.name ? `<b>${esc(l.name)}</b>` : ''}</${tag}>`;

/* scene: { design, name, items: [{ name, colour, dim, label }], own, onTap }
   `own` is the large light a friend is writing. */
function paint(next) {
  scene = { items: [], ...next, shape: parts(next.design)[2] };
  dress(scene.design);
  scene.items = scene.items.slice(0, 40).map((l, i) => ({ ...l, seed: ((i * 2654435761) % 4294967296) / 4294967296 }));
  lights.innerHTML = scene.items.map(l => lightHtml(l)).join('') + (scene.own ? lightHtml({ ...scene.own, seed: .3 }) : '');
  [...lights.children].forEach((el, i) => {
    const l = scene.items[i] || scene.own;
    if (l.dim) el.classList.add('dim');
    el.setAttribute('aria-label', l.label || (l.name ? `Wish from ${l.name}` : 'A wish'));
    el.onclick = () => { poke(el, l.colour); scene.onTap?.(l, el); };
  });
  arrange();
}
function arrange() {
  const W = stage.clientWidth, H = stage.clientHeight;
  let y = $('.bar').offsetHeight + 4;
  const nameH = Math.max(56, Math.min(H * .2, 170));
  stars.set(scene.name || '', W / 2, y + nameH / 2, Math.min(W * .84, 640), nameH);
  if (scene.name) y += nameH;
  if (!big.hidden) { big.style.top = y + 2 + 'px'; y += big.offsetHeight + 8; }
  const bottom = H * (scene.own ? .56 : .9), n = scene.items.length, zone = Math.max(60, bottom - y), side = W * .04, w = W - side * 2;
  const els = [...lights.children];
  if (n) {
    const cols = Math.max(1, Math.min(n, Math.round(Math.sqrt(n * w / zone * 1.25)))), rows = Math.ceil(n / cols), ch = zone / rows;
    scene.items.forEach((l, i) => {
      const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - row * cols : cols, cw = w / inRow;
      const size = Math.max(16, Math.min(W < 600 ? 62 : 84, (w / cols) * .74, (ch - 24) * .7));
      const free = [Math.max(0, cw - size * 1.3), Math.max(0, ch - size * 1.33 - 26)];
      const a = l.seed - .5, b = ((l.seed * 7.31) % 1) - .5;
      place(els[i], side + cw * (i % cols + .5) + a * free[0] * .8, y + ch * (row + .5) + b * free[1] * .9 - 8, size);
    });
  }
  if (scene.own) place(els[n], W / 2, H * .7, Math.min(104, H * .2));
  if (document.body.dataset.view === 'open' && n) place(els[0], W / 2, H * .6, Math.min(170, H * .24));
}
function place(el, x, y, size) {
  el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.setProperty('--s', size + 'px');
  el.classList.toggle('tiny', size < 34);
}
new ResizeObserver(() => { if (scene.design) arrange(); }).observe(stage);

function centre(el) {
  const s = stage.getBoundingClientRect(), b = el.querySelector('svg').getBoundingClientRect();
  return [b.left - s.left + b.width / 2, b.top - s.top + b.height / 2];
}
function poke(el, colour) {
  if (document.body.dataset.view === 'open') return;
  const [x, y] = centre(el);
  fw.peony(x, y, hues(colour), .42); sound.fizz(.5);
  if (!fw.calm) el.firstElementChild.animate([{ rotate: '0deg' }, { rotate: '-13deg' }, { rotate: '10deg' }, { rotate: '-5deg' }, { rotate: '0deg' }], 600);
}
/* A light drifts up from below into its place. */
function floatIn(el, delay = 0, big = false) {
  if (fw.calm) return;
  el.animate([{ translate: `0 ${stage.clientHeight * (big ? .35 : .5)}px`, scale: big ? 2.1 : .5, opacity: big ? 1 : 0 }, { opacity: 1, offset: .3 }, { translate: '0 0', scale: 1, opacity: 1 }],
    { duration: big ? 2600 : 1500, delay, easing: 'cubic-bezier(.25,.7,.3,1)', fill: 'backwards' });
}
const floatAll = () => [...lights.children].forEach((el, i) => floatIn(el, i * 90));

/* The sky answers a tap with a small firework. */
stage.addEventListener('click', e => {
  if (e.target.closest('button, a, .letter')) return;
  const b = stage.getBoundingClientRect(), all = Object.keys(COLOURS);
  fw.peony(e.clientX - b.left, e.clientY - b.top, hues(all[Math.floor(Math.random() * all.length)]), .5); sound.fizz(.6);
});
stage.addEventListener('pointermove', e => {
  if (fw.calm || e.pointerType !== 'mouse') return;
  const b = stage.getBoundingClientRect();
  stage.style.setProperty('--mx', ((e.clientX - b.left) / b.width - .5).toFixed(3));
  stage.style.setProperty('--my', ((e.clientY - b.top) / b.height - .5).toFixed(3));
});

/* Lighting a wish: it climbs, bursts, and the owner's name goes up. False if another view took over. */
async function fire(wish, el) {
  const id = ++show, live = () => id === show, k = hues(wish.colour);
  fw.clear();
  const W = stage.clientWidth, H = stage.clientHeight, cx = W / 2, cy = H * .27, [x0, y0] = centre(el);
  hint.textContent = '';
  if (fw.calm) el.style.visibility = 'hidden';
  else {
    sound.fizz(1);
    await el.animate([{ scale: 1, filter: 'brightness(1)' }, { scale: 1.14, filter: 'brightness(1.7)' }], { duration: 750, easing: 'ease-in' }).finished;
    if (!live()) return false;
    sound.whistle(.95);
    el.animate([{ translate: '0 0', scale: 1.14, filter: 'brightness(1.7)' }, { translate: `0 ${cy - y0}px`, scale: .2, filter: 'brightness(2.4)' }], { duration: 950, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' });
    await fw.rocket(x0, y0 + 20, cx, cy, .95);
    if (!live()) return false;
    el.style.visibility = 'hidden';
  }
  sound.boom(); fw.peony(cx, cy, k);
  const w = Math.min(W * .86, 860), h = H * .28;
  fw.text(wish.to, cx, cy, w, h, k);
  await wait(fw.calm ? 600 : 3300);
  if (!live()) return false;
  (async () => {                                 // the encore plays behind the letter
    await wait(1100); if (!live()) return;
    sound.boom(); fw.peony(cx, cy, k, .8); fw.text(`Happy ${YEAR}`, cx, cy, w * .85, h, k, 5);
    if (fw.calm) return;
    await wait(6200);
    for (let i = 0; i < 7 && live(); i++) {
      sound.boom(); fw.peony(W * (.15 + Math.random() * .7), H * (.12 + Math.random() * .25), hues(Object.keys(COLOURS)[i % 5]), .7);
      await wait(700 + Math.random() * 900);
    }
  })();
  return true;
}

/* ---------- navigation ---------- */
function setView(v) {
  show++; fw.clear(); letter.hidden = true; letter.innerHTML = ''; big.hidden = true; hint.textContent = '';
  document.body.dataset.view = v; scrollTo(0, 0);
}
/* Pages are single path segments: /<uuid> (friends send wishes here), /shyam (the owner
   opens the sky here), /me (shortcut to your own sky), /open, /w-<id>.
   Opened as a local file they fall back to #/shyam. */
const LOCAL = location.protocol === 'file:';
const ROOT = LOCAL ? location.href.split('#')[0] + '#/' : location.origin + '/';
const shown = ROOT.replace(/^https?:\/\//, '').replace(/^file:.*/, 'your-site/');
const linkTo = page => ROOT + page;
const go = page => { history.pushState(null, '', linkTo(page)); route(); };
const RESERVED = /^(me|open|index|api|w-.*|open-.*)$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const slugify = s => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);

/* Submits once at a time and reports failures next to the button. */
function onSubmit(form, work) {
  const err = form.querySelector('.error'), btn = form.querySelector('.primary');
  form.onsubmit = async e => {
    e.preventDefault(); err.textContent = ''; btn.disabled = true;
    try {
      const bad = await work();
      if (bad) { err.textContent = bad[1]; const f = form[bad[0]]; if (f) { f.setAttribute('aria-invalid', 'true'); f.focus(); } }
    } catch (e) { console.error(e); err.textContent = 'That didn’t work. Check your connection and try again.'; }
    btn.disabled = false;
  };
}
const clearError = (form, e) => { e.target.removeAttribute('aria-invalid'); form.querySelector('.error').textContent = ''; };

/* ---------- customising ---------- */
const designer = design => {
  const [sky, spot, shape] = parts(design);
  const row = (legend, name, on, all, inner) => `<fieldset><legend>${legend}</legend><div class="swatches n${Object.keys(all).length}">
    ${Object.keys(all).map(id => `<label class="swatch ${name}-${id}"><input type="radio" name="${name}" value="${id}" ${id === on ? 'checked' : ''}>${inner(id)}<span>${Array.isArray(all[id]) ? all[id][0] : all[id]}</span></label>`).join('')}</div></fieldset>`;
  return row('Sky', 'sky', sky, SKIES, () => '<i></i>')
    + row('Place', 'spot', spot, PLACES, id => `<i><svg viewBox="390 10 420 250" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${PLACES[id][1]}</svg></i>`)
    + row('Wishes float as', 'shape', shape, SHAPES, id => `<i>${shapeSvg(id)}</i>`)
    + '<button class="shuffle" type="button">Surprise me</button>';
};
const picked = f => `${f.sky.value}-${f.spot.value}-${f.shape.value}`;
function wireShuffle(form, changed) {
  form.querySelector('.shuffle').onclick = () => {
    for (const [k, all] of [['sky', SKIES], ['spot', PLACES], ['shape', SHAPES]]) {
      const rest = Object.keys(all).filter(id => id !== form[k].value);
      form[k].value = rest[Math.floor(Math.random() * rest.length)];
    }
    changed();
  };
}
const sample = () => Object.keys(COLOURS).concat('gold', 'pink').map(colour => ({ colour }));

/* ---------- pages ---------- */
let nameHint = '';
function home() {
  setView('home');
  const me = store.me(), d = { name: nameHint, design: DEFAULT };
  const draw = () => paint({ design: d.design, name: d.name || 'Your name', items: sample() });
  panel.innerHTML = `<form novalidate>
    <h1>Make your sky. Friends fill it with wishes.</h1>
    <p class="lead">Every wish floats up as a light with their name on it. At midnight on 31 December, you light them one by one.</p>
    <label>Your name<input name="who" maxlength="18" autocomplete="given-name" value="${esc(d.name)}"></label>
    ${designer(d.design)}
    <label>Your sky link<div class="slug"><span>${esc(shown)}</span><input name="slug" maxlength="24" autocomplete="off" autocapitalize="none" spellcheck="false" value="${slugify(d.name)}"></div></label>
    <p class="error" role="alert"></p>
    <button class="primary">Make my sky</button>
    <a class="quiet" href="${me ? '/me' : '/open'}">${me ? `Go to ${esc(me.name)}’s sky` : 'I have an access code'}</a></form>`;
  draw(); floatAll(); hint.textContent = 'Tap the sky';
  const form = panel.querySelector('form'); let own = false;
  const changed = () => { d.design = picked(form); draw(); };
  wireShuffle(form, changed);
  form.oninput = e => {
    clearError(form, e);
    if (e.target.name === 'slug') { own = !!e.target.value; return; }
    if (e.target.name !== 'who') return changed();
    d.name = form.who.value; if (!own) form.slug.value = slugify(d.name);
    draw();
  };
  onSubmit(form, async () => {
    const name = form.who.value.trim(), slug = form.slug.value = slugify(form.slug.value);
    if (!name) return ['who', 'Add your name.'];
    if (slug.length < 2) return ['slug', 'Type a link name in English letters, like shyam.'];
    if (RESERVED.test(slug) || !await store.createPage({ slug, name, design: picked(form) })) return ['slug', `“${slug}” is taken. Try ${slug.slice(0, 18)}-${YEAR}.`];
    go('me');
  });
}

/* /<uuid>: a friend sends a wish */
let replyFrom;
function compose(page) {
  setView('compose');
  const me = store.me(), mine = !!me && me.share === page.share, all = Object.keys(COLOURS);
  const d = { from: replyFrom ?? (mine ? '' : me?.name ?? ''), message: '', colour: all[Math.floor(Math.random() * all.length)] };
  replyFrom = undefined;
  const others = page.colours.map(colour => ({ colour }));
  const draw = () => paint({ design: page.design, name: page.name, items: others, own: { name: d.from.trim() || 'You', colour: d.colour } });
  panel.innerHTML = `<form novalidate>
    <h1>Send a wish into ${esc(page.name)}’s sky</h1>
    <p class="lead">${isOpen() ? `Only ${esc(page.name)} can read it.` : `Only ${esc(page.name)} can read it, and only after midnight on 31 December.`}</p>
    <label>Your name<input name="from" maxlength="18" autocomplete="given-name" value="${esc(d.from)}"></label>
    <fieldset><legend>Colour of your light</legend><div class="swatches n5 dots">
      ${all.map(id => `<label class="swatch" style="--c:${COLOURS[id][1]}"><input type="radio" name="colour" value="${id}" ${id === d.colour ? 'checked' : ''}><i></i><span>${COLOURS[id][0]}</span></label>`).join('')}
    </div></fieldset>
    <label>Your wish<textarea name="message" maxlength="280" rows="4"></textarea></label>
    <div class="starters"><span>Need a start?</span>${STARTERS.map(([n], i) => `<button type="button" data-i="${i}">${n}</button>`).join('')}</div>
    <p class="error" role="alert"></p>
    <button class="primary">Send it up</button>
    ${mine ? '<a class="quiet" href="/me">This is your sky. Go to it</a>' : ''}
  </form>`;
  draw(); floatAll();
  hint.textContent = others.length ? `${others.length}${others.length === 40 ? '+' : ''} ${others.length === 1 ? 'wish' : 'wishes'} up there already` : 'Yours will be the first one up';
  const form = panel.querySelector('form');
  form.oninput = e => { clearError(form, e); d[e.target.name] = e.target.value; if (e.target.name !== 'message') draw(); };
  panel.querySelector('.starters').onclick = e => {
    if (e.target.dataset.i) { d.message = form.message.value = STARTERS[e.target.dataset.i][1]; clearError(form, { target: form.message }); form.message.focus(); }
  };
  onSubmit(form, async () => {
    const c = { from: d.from.trim(), message: d.message.trim(), colour: d.colour };
    if (!c.from) return ['from', 'Add your name so they know who it’s from.'];
    if (!c.message) return ['message', 'Write a wish, or pick a starter.'];
    await store.sendWish({ ...c, share: page.share });
    sent(page, c, others);
  });
}

function sent(page, c, others) {
  setView('sent');
  const me = store.me(); if (!me) nameHint = c.from;
  paint({ design: page.design, name: page.name, items: [{ name: c.from, colour: c.colour }, ...others] });
  floatIn(lights.firstElementChild, 0, true); sound.whistle(1.4);
  hint.textContent = isOpen() ? '' : 'Sealed until midnight, 31 December';
  panel.innerHTML = `<div><h1>Your wish is in ${esc(page.name)}’s sky</h1>
    <p class="lead">${isOpen() ? 'They can light it now.' : 'They’ll light it when the clock hits 12.'}${me ? '' : ' Now make your own sky and get wishes too.'}</p>
    <a class="primary" href="${me ? '/me' : '/'}">${me ? 'Go to your sky' : 'Make my sky'}</a>
    <a class="quiet" href="/${page.share}">Send ${esc(page.name)} another</a></div>`;
}

async function openWish(id) {
  const n = ++nav, box = await store.received(); if (n !== nav) return;
  const w = box?.wishes.find(w => w.id === id); if (!w) return missing();
  if (!w.message) return go('me');
  setView('open'); panel.innerHTML = '';
  let lit = false;
  paint({ design: box.design, items: [{ name: w.from, colour: w.colour }], onTap: async (_, el) => {
    if (lit) return; lit = true;
    if (!await fire(w, el)) return;
    store.markOpened(id).catch(() => {});
    const next = box.wishes.find(x => !x.opened && x.id !== id);
    letter.innerHTML = `<p class="dear">${esc(w.to)},</p><p class="msg">${esc(w.message)}</p><p class="sign">${esc(w.from)}</p>
      <div class="acts">${next ? `<a class="primary" href="/w-${next.id}">Light the next one</a>` : ''}
      ${w.fromShare ? `<button class="${next ? 'second' : 'primary'} back" type="button">Send one back to ${esc(w.from)}</button>` : ''}
      <button class="quiet again" type="button">Light it again</button><a class="quiet" href="/me">Back to your sky</a></div>`;
    letter.hidden = false;
    const back = letter.querySelector('.back');
    if (back) back.onclick = () => { replyFrom = w.to; go(w.fromShare); };
    letter.querySelector('.again').onclick = () => openWish(id);
    $('#live').textContent = `${w.to}, ${w.message} From ${w.from}`;
  } });
  floatAll(); hint.textContent = 'Tap to light it';
}

/* /shyam once unlocked: your wishes, your link, your code */
let mineCount = 0;
async function mine() {
  const me = store.me(); if (!me) return unlock('');
  const at = ++nav, box = await store.received(); if (at !== nav) return;
  if (!box) { store.lock(); return unlock(me.slug); }
  setView('sky');
  big.hidden = box.open;
  if (!box.open && isOpen()) setTimeout(() => { if (at === nav) mine().catch(() => {}); }, 4000);   // this clock runs ahead of the server
  panel.innerHTML = `<div><h1></h1><ul class="list"></ul>
    <p class="lead"><b>Link for friends.</b> Send it to them or put it on your status. They can only send a wish there.</p>
    <div class="link"><input readonly aria-label="Link for friends" value="${esc(linkTo(box.share))}"><button type="button" class="copy">Copy</button></div>
    <a class="primary" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Send a New Year wish into my sky. I light them all at midnight on 31 December:\n' + linkTo(box.share))}">Share on WhatsApp</a>
    <div class="code"><b>${me.code}</b><span>Your access code. Keep it private. To open your sky on any phone, go to <u>${esc(shown + me.slug)}</u> and enter it.</span></div>
    <details><summary>Customise your sky</summary><form class="redesign">${designer(box.design)}<p class="error" role="alert"></p></form></details>
    <button class="quiet lock" type="button">Lock on this device</button></div>`;
  fill(box, me); floatAll();

  const copy = panel.querySelector('.copy');
  copy.onclick = async () => {
    const i = panel.querySelector('.link input'); i.select();
    try { await navigator.clipboard.writeText(i.value); } catch { document.execCommand('copy'); }
    copy.textContent = 'Copied'; setTimeout(() => copy.textContent = 'Copy', 1800);
  };
  const re = panel.querySelector('.redesign'), changed = async () => {
    box.design = picked(re); fill(box, me);
    try { await store.setDesign(box.design); re.querySelector('.error').textContent = ''; }
    catch { re.querySelector('.error').textContent = 'That didn’t save. Check your connection and pick it again.'; }
  };
  re.onsubmit = e => e.preventDefault(); re.onchange = changed; wireShuffle(re, changed);
  panel.querySelector('.lock').onclick = () => { store.lock(); go(me.slug); };

  /* New wishes float in while the page is open. */
  const watch = setInterval(async () => {
    if (at !== nav || document.body.dataset.view !== 'sky') return clearInterval(watch);
    if (document.hidden) return;
    const fresh = await store.received().catch(() => null);
    if (at !== nav || !fresh || fresh.wishes.length <= mineCount) return;
    const added = fresh.wishes.length - mineCount;
    Object.assign(box, { wishes: fresh.wishes, open: fresh.open }); fill(box, me);
    [...lights.children].slice(0, added).forEach((el, i) => floatIn(el, i * 300, true));
    sound.whistle(1.2);
  }, 20000);
}
function fill(box, me) {
  const list = box.wishes, n = mineCount = list.length;
  panel.querySelector('h1').textContent = n ? `${n} ${n === 1 ? 'wish' : 'wishes'} in your sky, ${me.name}` : `${me.name}, your sky is ready`;
  const ul = panel.querySelector('.list'); ul.hidden = !n;
  const shape = parts(box.design)[2];
  ul.innerHTML = list.map(w => `<li><a style="--c:${hues(w.colour)[0]}" ${box.open ? `href="/w-${w.id}"` : ''}>${shapeSvg(shape)}<b>${esc(w.from)}</b><span>${!box.open ? 'Sealed' : w.opened ? 'Opened' : 'Not lit yet'}</span></a></li>`).join('');
  hint.textContent = !n ? 'Waiting for the first wish' : box.open ? 'Tap a wish to light it' : 'Sealed until midnight';
  paint({ design: box.design, name: me.name,
    items: list.map(w => ({ name: w.from, colour: w.colour, id: w.id, dim: w.opened, label: `Wish from ${w.from}, ${!box.open ? 'sealed' : w.opened ? 'opened' : 'not lit yet'}` })),
    onTap: l => { if (box.open) go('w-' + l.id); else hint.textContent = `${l.name}’s wish opens at midnight`; } });
}

async function unlock(slug) {
  const n = ++nav, p = slug && await store.getPage(slug); if (n !== nav) return;
  if (slug && !p) return missing();
  setView('unlock');
  paint({ design: p ? p.design : DEFAULT, name: p ? p.name : 'Your sky' }); hint.textContent = 'Locked';
  panel.innerHTML = `<form novalidate><h1>${p ? `Open ${esc(p.name)}’s sky` : 'Go to your sky'}</h1>
    <p class="lead">${isOpen() ? 'Use the access code you got when you made your sky.' : 'Use your access code. Wishes stay sealed until midnight on 31 December.'}</p>
    ${p ? `<input type="hidden" name="slug" value="${esc(p.slug)}">` : `<label>Your sky link<div class="slug"><span>${esc(shown)}</span><input name="slug" maxlength="24" autocapitalize="none" autocomplete="username" spellcheck="false"></div></label>`}
    <label>Access code<input name="code" maxlength="8" autocapitalize="characters" autocomplete="off" spellcheck="false"></label>
    <p class="error" role="alert"></p>
    <button class="primary">Go to my sky</button>
    ${p ? '' : '<a class="quiet" href="/">I don’t have a sky yet</a>'}</form>`;
  const form = panel.querySelector('form');
  form.oninput = e => clearError(form, e);
  onSubmit(form, async () => {
    if (!await store.unlock(slugify(form.slug.value), form.code.value)) return ['code', p ? 'That code isn’t right. Check it and try again.' : 'That link and code don’t match. Check both and try again.'];
    go('me');
  });
}

function notice(title, text, actions) {
  setView('notice'); paint({ design: DEFAULT });
  panel.innerHTML = `<div><h1>${title}</h1><p class="lead">${text}</p>${actions}</div>`;
}
const missing = () => notice('Nothing here yet', 'The link may be cut short. Ask your friend to send it again.', '<a class="primary" href="/">Make your own sky</a><a class="quiet" href="/open">I have an access code</a>');
function offline() {
  notice('Can’t reach the sky', 'Check your internet connection and try again.', '<button class="primary" type="button">Try again</button>');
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
  const me = store.me();
  if (page === 'me') {
    if (!me) return unlock('');
    history.replaceState(null, '', linkTo(page = me.slug));
  }
  if (page === me?.slug) return mine();
  if (page === 'open') return unlock('');
  if (page.startsWith('w-')) return openWish(page.slice(2));
  if (!UUID.test(page)) return unlock(page.replace(/^open-/, ''));
  const p = await store.getShared(page); if (n !== nav) return;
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
  big.innerHTML = t.map((n, i) => `<span><b>${p(n)}</b>${['days', 'hours', 'min', 'sec'][i]}</span>`).join('');
  if (!wasOpen && isOpen()) { wasOpen = true; if (document.body.dataset.view === 'sky') route(); }   // the sky unseals on the stroke
  if (s) setTimeout(tick, 1000 - Date.now() % 1000);
})();
route();
