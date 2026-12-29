/* Everything an owner can choose: "sky-place-shape", e.g. aurora-sea-lantern. */
const SKIES = { midnight: 'Midnight', aurora: 'Aurora', dusk: 'Dusk', galaxy: 'Galaxy', snow: 'Snow' };

const PLACES = (() => {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const far = 'var(--far)', near = 'var(--near)';

  let roofs = '';
  for (const [fill, base, vary, win] of [[far, 105, 95, 0], [near, 60, 75, 1]]) {
    for (let x = -10; x < 1210;) {
      const w = 48 + r() * 72, h = base + r() * vary, y = 260 - h;
      roofs += `<rect x="${x}" y="${y}" width="${w + 1}" height="${h}" fill="${fill}"/>`;
      if (r() > .5) roofs += `<path d="M${x + 9} ${y}v-9h3v-13h17v13h3v9z" fill="${fill}"/>`;
      else if (r() > .4) roofs += `<path d="M${x + w - 15} ${y}v-28m-8 6h16m-13 6h10" stroke="${fill}" stroke-width="2"/>`;
      if (win) for (let i = x + 9; i < x + w - 12; i += 15) for (let j = y + 12; j < 250; j += 20)
        if (r() > .66) roofs += `<rect class="win" style="animation-delay:${-(r() * 20).toFixed(1)}s" x="${i}" y="${j}" width="7" height="9" fill="#ffb51f" opacity="${(.4 + r() * .5).toFixed(2)}"/>`;
      x += w;
    }
  }

  const peaks = [[80, 95], [250, 45], [420, 110], [600, 28], [790, 100], [960, 52], [1130, 105]];
  let hills = `<path d="M-20 260V170${peaks.map(([x, y]) => `L${x} ${y}L${x + 85} ${y + 72}`).join('')}L1220 150V260z" fill="${far}"/>`;
  hills += peaks.map(([x, y]) => `<path d="M${x} ${y}l22 19-9 7-8-5-7 9-8-6-9 6-7-5z" fill="#fff" opacity=".55"/>`).join('');
  hills += `<path d="M-20 260V205Q80 160 190 200T400 196T610 206T830 190T1040 206T1220 186V260z" fill="${near}"/>`;
  for (let x = -5; x < 1210; x += 13 + r() * 24) { const h = 20 + r() * 26, y = 208 + r() * 22; hills += `<path d="M${x} ${y - h}l${h * .3} ${h}h${-h * .6}z" fill="${near}"/>`; }

  let sea = `<path d="M-20 142Q90 108 220 132T430 142z" fill="${far}"/><rect x="-20" y="140" width="1240" height="120" fill="${near}"/>`;
  for (let i = 0; i < 58; i++) { const y = 146 + r() * 108, w = 14 + r() * 60; sea += `<rect class="wave" style="animation-delay:${-(r() * 6).toFixed(1)}s" x="${r() * 1200}" y="${y}" width="${w}" height="2" fill="#fff" opacity=".3"/>`; }
  for (let i = 0; i < 13; i++) sea += `<rect class="wave" style="animation-delay:${-(r() * 6).toFixed(1)}s" x="${735 - i * 2 + r() * 14}" y="${146 + i * 8}" width="${30 + i * 5}" height="3" fill="#ffe9b0" opacity=".75"/>`;
  sea += `<g class="boat"><path d="M455 172h76l-13 17h-49z" fill="#d8291c"/><path d="M491 168V112l30 52z" fill="#fff1cf"/><path d="M486 168V122l-20 42z" fill="#ffc53d"/></g>`;

  const dome = (x, y, w, h) => `<path d="M${x - w / 2} ${y}C${x - w * .72} ${y - h * .55} ${x - w * .1} ${y - h * .72} ${x} ${y - h}C${x + w * .1} ${y - h * .72} ${x + w * .72} ${y - h * .55} ${x + w / 2} ${y}z"/><path d="M${x} ${y - h - 13}v15" stroke="var(--near)" stroke-width="3"/>`;
  const arch = (x, y, w, h) => `<path d="M${x - w / 2} ${y}v${-h * .6}q0 ${-h * .25} ${w / 2} ${-h * .4}q${w / 2} ${h * .15} ${w / 2} ${h * .4}v${h * .6}z" fill="#ffb51f" opacity=".85"/>`;
  const palace = `<path d="M-20 260V190Q150 160 330 186T700 180T1220 176V260z" fill="${far}"/>
    <g fill="${near}"><rect x="-20" y="232" width="1240" height="30"/><rect x="440" y="142" width="320" height="100"/><rect x="535" y="118" width="130" height="110"/>
    ${dome(600, 120, 108, 86)}${dome(485, 144, 46, 40)}${dome(715, 144, 46, 40)}
    ${[352, 412, 788, 848].map(x => `<rect x="${x - 7}" y="98" width="14" height="140"/><rect x="${x - 12}" y="130" width="24" height="5"/>${dome(x, 99, 24, 24)}`).join('')}
    ${[120, 1080].map(x => `<rect x="${x - 60}" y="188" width="120" height="50"/>${dome(x, 190, 60, 48)}`).join('')}</g>
    ${arch(600, 232, 58, 84)}${[470, 508, 692, 730].map(x => arch(x, 232, 22, 44)).join('')}${[470, 508, 692, 730].map(x => arch(x, 178, 16, 24)).join('')}${[92, 120, 148, 1052, 1080, 1108].map(x => arch(x, 232, 16, 26)).join('')}`;

  return { rooftops: ['Rooftops', roofs], mountains: ['Mountains', hills], sea: ['Sea', sea], palace: ['Palace', palace] };
})();

/* What each wish floats as. --c is the colour the friend picked. */
const SHAPES = {
  lantern: ['Lanterns', `<path d="M4 24Q4 3 30 3T56 24L47 68Q30 75 13 68z" fill="var(--c)"/><path d="M4 24Q4 3 30 3T56 24L54 34Q30 44 6 34z" fill="#0b123322"/><path d="M20 5Q14 34 23 71M40 5Q46 34 37 71" stroke="#0b123333" stroke-width="1.500" fill="none"/><path class="flame" d="M30 38q15 16 9 32-9 3-18 0-6-16 9-32z" fill="#fff8dc" opacity=".9"/><ellipse cx="30" cy="69.500" rx="17" ry="3.500" fill="none" stroke="#0b1233" stroke-opacity=".55" stroke-width="2.500"/>`],
  star: ['Stars', `<path d="M30 4l8 21 22 2-17 15 5 23-18-12-18 12 5-23L0 27l22-2z" fill="var(--c)"/><path class="flame" d="M30 17l5 13 13 1-10 9 3 14-11-8-11 8 3-14-10-9 13-1z" fill="#fff8dc" opacity=".75"/>`],
  kite: ['Kites', `<path d="M30 0L56 26 30 58 4 26z" fill="var(--c)"/><path d="M30 0L56 26 30 58z" fill="#0b123333"/><path d="M4 26Q30 12 56 26M30 0v58" stroke="#fff8dc" stroke-width="2" fill="none"/><path class="tail" d="M30 58q-9 7 0 11t-2 9" stroke="#fff8dc" stroke-width="2.500" fill="none"/>`],
  balloon: ['Balloons', `<path d="M30 2C48 2 56 15 56 28 56 44 41 55 30 58 19 55 4 44 4 28 4 15 12 2 30 2z" fill="var(--c)"/><path d="M25 62l5-6 5 6z" fill="var(--c)"/><path d="M14 24q2-12 12-15" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".8"/><path d="M30 62q-6 6 0 9t0 8" stroke="#fff1cf" stroke-width="1.500" fill="none"/>`],
};
const shapeSvg = shape => `<svg viewBox="0 0 60 80" aria-hidden="true">${SHAPES[shape][1]}</svg>`;

/* Friends pick one of these. The rest of each list colours its firework. */
const COLOURS = {
  gold: ['Gold', '#ffc53d', '#ff9d5c', '#fff1c9'], red: ['Red', '#ff5a4a', '#ffc53d', '#ffd9c9'], pink: ['Pink', '#ff86b0', '#ffd45e', '#ffe0ee'],
  teal: ['Teal', '#5fe0cf', '#8fb8ff', '#e2fff9'], blue: ['Blue', '#7db8ff', '#ff86b0', '#e5f1ff'],
};
const hues = colour => (COLOURS[colour] || COLOURS.gold).slice(1);

const DEFAULT = 'midnight-rooftops-lantern';
const parts = design => {
  const [a, b, c] = (design || '').split('-');
  return [SKIES[a] ? a : 'midnight', PLACES[b] ? b : 'rooftops', SHAPES[c] ? c : 'lantern'];
};

/* Moving layer behind each sky. */
const FX = {
  midnight: '<i class="shoot"></i><i class="shoot two"></i>',
  aurora: '<i class="ribbon"></i><i class="ribbon two"></i><i class="ribbon three"></i>',
  dusk: '<i class="cloud"></i><i class="cloud two"></i><i class="cloud three"></i>',
  galaxy: '<i class="swirl"></i><i class="shoot"></i>',
  snow: Array.from({ length: 46 }, () => { const s = 2 + Math.random() * 4; return `<i class="flake" style="left:${Math.random() * 100}%;--z:${s.toFixed(1)}px;--w:${(Math.random() * 60 - 30).toFixed(0)}px;animation-duration:${(17 - s * 2 + Math.random() * 4).toFixed(1)}s;animation-delay:${-(Math.random() * 18).toFixed(1)}s"></i>`; }).join(''),
};
