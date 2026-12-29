/* The sky globe: a glass ball holding a small place, a living sky and one light per wish.
   This is the source of globe.js. After editing, rebuild it:
   npm i --no-save three@0.188 esbuild && npx esbuild scene.js --bundle --minify --format=iife --outfile=globe.js */
import * as T from 'three';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return new T.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const ease = k => 1 - Math.pow(1 - k, 3), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GROUND = -.95, R = 2;

/* top, middle, horizon, ground, base, light */
const THEMES = {
  midnight: ['#0b1440', '#2a3c96', '#d9718a', '#33406f', '#8e1f1a', '#ffd9a0', 0],
  aurora: ['#041a30', '#0b4458', '#1c8f7c', '#dff3f0', '#0d4a4f', '#c9fff0', 1],
  dusk: ['#4a2275', '#c94f7c', '#ffb35c', '#8a4a5c', '#5a2c1b', '#ffc890', 2],
  galaxy: ['#12062f', '#4a1f86', '#a04bb8', '#4b3a7d', '#3c1556', '#e6c8ff', 3],
  snow: ['#28496f', '#6f9bc0', '#d3e6f2', '#f5fbff', '#efe6d6', '#ffffff', 4],
};

const skyShader = {
  vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `
    varying vec3 d; uniform vec3 top, mid, low; uniform float t, mode, k;
    float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
    float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
    float fbm(vec3 p){ return n(p)*.55 + n(p*2.1)*.3 + n(p*4.3)*.15; }
    void main(){
      vec3 c = mix(low, mid, smoothstep(-.42,.12,d.y)); c = mix(c, top, smoothstep(.05,.85,d.y));
      vec3 q = d*17., i = floor(q); float r = h(i);
      vec3 o = fract(q) - .5 - (vec3(h(i+3.),h(i+7.),h(i+11.))-.5)*.55;
      float star = smoothstep(.13,.02,length(o)) * step(.8,r) * (.55+.45*sin(t*(1.+r*2.)+r*60.));
      c += star * smoothstep(-.3,.3,d.y) * (mode > 3.5 ? .35 : mode > 1.5 && mode < 2.5 ? .45 : 1.) * vec3(1.,.95,.82);
      float a = atan(d.z,d.x);
      if (mode > .5 && mode < 1.5) {
        for (float j=0.; j<2.; j++) {
          float y0 = .22 + j*.27 + .1*sin(a*2.+t*.32+j*2.) + .05*sin(a*5.-t*.5);
          float b = smoothstep(-.03,.05,d.y-y0) * exp(-max(0.,d.y-y0)*(5.-j)) * (.55+.45*sin(a*34.+sin(a*6.+t*.7)*4.)*.6);
          c += k * b * mix(vec3(.15,1.,.62), vec3(.62,.35,1.), clamp((d.y-y0)*2.6 + j*.35,0.,1.)) * .85;
        }
      } else if (mode > 1.5 && mode < 2.5) {
        float cl = smoothstep(.5,.75,fbm(vec3(d.x*2.+t*.03, d.y*8., d.z*2.)));
        c = mix(c, vec3(1.,.72,.62), k * cl * .55 * smoothstep(.75,.0,abs(d.y-.15)));
      } else if (mode > 2.5 && mode < 3.5) {
        float band = dot(d, normalize(vec3(.55,.75,.2))), f = fbm(d*3.4 + vec3(t*.02));
        float g = exp(-band*band*9.) * smoothstep(.25,.8,f);
        c += k * g * mix(vec3(1.,.42,.78), vec3(.4,.6,1.), n(d*2.6)) * 1.15;
      } else if (mode < .5) {
        c += k * vec3(.5,.42,.9) * .22 * smoothstep(.4,.8,fbm(d*2.6+t*.015)) * smoothstep(-.1,.5,d.y);
      }
      gl_FragColor = vec4(c, 1.);
    }`,
};
const glassShader = {
  vertexShader: 'varying vec3 nn, v; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); nn = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
  fragmentShader: `varying vec3 nn, v; uniform vec3 tint;
    float win(vec2 p, vec2 c, vec2 s, float r){ vec2 q = abs(p-c)-s+r; return smoothstep(.03,-.03,length(max(q,0.))+min(max(q.x,q.y),0.)-r); }
    void main(){ float f = pow(1.-max(dot(nn,v),0.), 2.6);
      float hi = win(nn.xy, vec2(-.55,.56), vec2(.1,.16), .05) * .5 + win(nn.xy, vec2(.62,-.5), vec2(.05,.09), .03) * .22;
      gl_FragColor = vec4(mix(tint, vec3(1.), .45 + hi), clamp(f*.72 + hi, 0., 1.)); }`,
};

const canvasTexture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); return m; };
const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .75, ...o });
const lit = (color, k = 1) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k) });
const lathe = (pts, n = 32) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n);
const onion = (w, h) => lathe([[w * .8, 0], [w, h * .18], [w * .96, h * .38], [w * .62, h * .62], [w * .2, h * .82], [.004, h]], 20);

/* ---------- the four places, standing on GROUND ---------- */
const PLACE = {
  rooftops(g, theme) {
    const r = seeded(11), walls = ['#e9b48a', '#d98b6a', '#f0d2a4', '#c9718a', '#8fb0c9', '#e3dcc9'].map(c => std(c));
    const win = lit('#ffc65c', 1.5), dark = std('#38406a'), tank = std('#26304f'), box = new T.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 64; i++) {
      const a = i * 2.39996, d = .16 + Math.sqrt(i / 64) * 1.34, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const w = .2 + r() * .1, dep = .2 + r() * .1, h = (.22 + r() * .52) * (1.25 - d * .42), b = new T.Group();
      b.position.set(x, GROUND, z); b.rotation.y = Math.round(r() * 4) * Math.PI / 2 + (r() - .5) * .25;
      const body = mesh(box, walls[Math.floor(r() * walls.length)], 0, h / 2, 0); body.scale.set(w, h, dep);
      const lid = mesh(box, dark, 0, h + .012, 0); lid.scale.set(w + .025, .025, dep + .025); b.add(body, lid);
      if (r() > .55) { b.add(mesh(new T.CylinderGeometry(.035, .035, .07, 10), tank, w * .2, h + .06, dep * .15)); }
      for (let y = .09; y < h - .05; y += .115) for (const sx of [-.24, .24]) for (const face of [1, -1])
        if (r() > .42) { const p = mesh(box, win, sx * w, y, face * dep / 2); p.scale.set(.04, .052, .008); b.add(p); }
      g.add(b);
    }
    const pts = [];                             // festoon lights over the roofs
    for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2; pts.push(new T.Vector3(Math.cos(a) * 1.28, GROUND + .62 - .1 * Math.abs(Math.sin(a * 4)), Math.sin(a) * 1.28)); }
    g.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: '#1a1f3d' })));
    const bulb = new T.SphereGeometry(.021, 8, 8), cols = ['#ffc53d', '#ff5a4a', '#5fe0cf', '#ff86b0'].map(c => lit(c, 1.4));
    pts.forEach((p, i) => i % 2 && g.add(mesh(bulb, cols[(i >> 1) % 4], p.x, p.y - .025, p.z)));
  },
  mountains(g, theme) {
    const r = seeded(5), rock = std(theme === 'dusk' ? '#8d5a7c' : '#6d7fa6', { flatShading: true }), snow = std('#ffffff', { flatShading: true, roughness: .5 });
    for (const [x, z, h, w] of [[-.35, -.45, 1.5, .72], [.55, -.6, 1.12, .6], [-1, -.15, .85, .46], [.98, -.02, .72, .42], [.1, -1.02, .98, .5]]) {
      const cone = new T.ConeGeometry(w, h, 7, 4), p = cone.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) < h * .45 && p.getY(i) > -h * .49) { p.setX(i, p.getX(i) * (.86 + r() * .3)); p.setZ(i, p.getZ(i) * (.86 + r() * .3)); }
      cone.computeVertexNormals();
      const spin = r() * 6; const m = mesh(cone, rock, x, GROUND + h / 2 - .03, z); m.rotation.y = spin; g.add(m);
      const cap = mesh(new T.ConeGeometry(w * .37, h * .37, 7, 1), snow, x, GROUND + h * .83 - .015, z); cap.rotation.y = spin; g.add(cap);
    }
    const leaf = std('#1f6a57', { flatShading: true }), trunk = std('#5b3a28'), cone = new T.ConeGeometry(1, 1, 7);
    for (let i = 0; i < 42; i++) {
      const a = r() * Math.PI * 1.25 - .2, d = .55 + r() * .85, s = .7 + r() * .6, t = new T.Group();
      t.add(mesh(new T.CylinderGeometry(.014, .016, .08, 6), trunk, 0, .04, 0));
      [[.085, .15, .13], [.065, .13, .21], [.043, .11, .285]].forEach(([w, h, y]) => { const m = mesh(cone, leaf, 0, y, 0); m.scale.set(w, h, w); t.add(m); });
      t.position.set(Math.cos(a) * d, GROUND, Math.sin(a) * d); t.scale.setScalar(s); g.add(t);
    }
    const hut = new T.Group(); hut.position.set(.12, GROUND, .72); hut.rotation.y = .35; hut.scale.setScalar(1.25);
    hut.add(mesh(new T.BoxGeometry(.3, .18, .22), std('#8a4b2d'), 0, .09, 0));
    const roof = mesh(new T.CylinderGeometry(.19, .19, .34, 3), snow, 0, .225, 0); roof.rotation.set(Math.PI / 2, 0, Math.PI / 2); roof.scale.z = .62; hut.add(roof);
    for (const x of [-.08, .08]) hut.add(mesh(new T.BoxGeometry(.055, .065, .01), lit('#ffc65c', 1.6), x, .1, .112));
    g.add(hut);
  },
  sea(g) {
    const geo = new T.CircleGeometry(1.72, 48, 0, Math.PI * 2), rings = new T.RingGeometry(.001, 1.72, 48, 14); geo.dispose(); rings.rotateX(-Math.PI / 2);
    const water = mesh(rings, new T.MeshStandardMaterial({ color: '#1d78a8', roughness: .22, metalness: .15, flatShading: true }), 0, GROUND + .06, 0); g.add(water);
    const p = rings.attributes.position, base = p.array.slice();
    const boat = new T.Group(), hull = new T.SphereGeometry(.2, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); hull.scale(1.5, .75, .65);
    boat.add(mesh(hull, std('#d8291c', { side: T.DoubleSide, roughness: .4 }), 0, .12, 0), mesh(new T.CylinderGeometry(.009, .009, .62, 8), std('#5b3a28'), 0, .4, 0));
    const sail = (s, c) => { const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(s, 0); sh.lineTo(0, Math.abs(s) * 1.75); return mesh(new T.ShapeGeometry(sh), std(c, { side: T.DoubleSide }), Math.sign(s) * .015, .17, 0); };
    boat.add(sail(.27, '#fff1cf'), sail(-.18, '#ffc53d')); boat.position.set(.35, GROUND, .62); boat.scale.setScalar(1.15); g.add(boat);
    const isle = mesh(new T.SphereGeometry(.42, 20, 10), std('#d9b77c', { flatShading: true }), -.62, GROUND - .02, -.3); isle.scale.y = .42; g.add(isle);
    const tower = new T.Group(); tower.position.set(-.62, GROUND + .14, -.3);
    for (let i = 0; i < 5; i++) tower.add(mesh(new T.CylinderGeometry(.088 - i * .009, .097 - i * .009, .13, 16), std(i % 2 ? '#fff6e6' : '#d8291c'), 0, .065 + i * .13, 0));
    tower.add(mesh(new T.CylinderGeometry(.045, .045, .08, 12), lit('#ffe08a', 1.8), 0, .69, 0), mesh(new T.ConeGeometry(.075, .08, 12), std('#d8291c'), 0, .77, 0));
    const beamGeo = new T.ConeGeometry(.16, 1.1, 20, 1, true); beamGeo.rotateZ(Math.PI / 2); beamGeo.translate(.55, 0, 0);
    const beam = mesh(beamGeo, new T.MeshBasicMaterial({ color: '#ffe9b0', transparent: true, opacity: .16, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }), 0, .69, 0); tower.add(beam); g.add(tower);
    return t => {
      for (let i = 0; i < p.count; i++) { const x = base[i * 3], z = base[i * 3 + 2]; p.setY(i, (Math.sin(x * 5 + t * 1.3) + Math.sin(z * 6 - t * 1.1 + x * 2)) * .021); }
      p.needsUpdate = true;
      boat.position.y = GROUND + .02 + Math.sin(t * 1.3) * .025; boat.rotation.set(Math.sin(t * .9) * .07, .5 + Math.sin(t * .2) * .25, Math.sin(t * 1.2) * .08); beam.rotation.y = t * .7;
    };
  },
  palace(g) {
    const wall = std('#f6e3cb', { roughness: .5 }), dome = std('#fff8ec', { roughness: .32 }), gold = std('#e0a93a', { metalness: .8, roughness: .3 }), glow = lit('#ffb84a', 1.45), box = new T.BoxGeometry(1, 1, 1);
    const cube = (w, h, d, x, y, z, m = wall) => { const c = mesh(box, m, x, GROUND + y + h / 2, z); c.scale.set(w, h, d); g.add(c); };
    const top = (w, h, x, y, z) => { g.add(mesh(onion(w, h), dome, x, GROUND + y, z), mesh(new T.ConeGeometry(.013, .12, 8), gold, x, GROUND + y + h + .04, z)); };
    const arch = (w, h) => { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h * .6); s.quadraticCurveTo(-w / 2, h * .82, 0, h); s.quadraticCurveTo(w / 2, h * .82, w / 2, h * .6); s.lineTo(w / 2, 0); return new T.ShapeGeometry(s); };
    cube(2.05, .1, 1.55, 0, 0, -.18); cube(1.12, .52, .8, 0, .1, -.25); cube(.5, .64, .9, 0, .1, -.25);
    g.add(mesh(new T.CylinderGeometry(.27, .29, .16, 24), wall, 0, GROUND + .82, -.25)); top(.33, .62, 0, .88, -.25);
    for (const x of [-.4, .4]) for (const z of [-.5, 0]) { g.add(mesh(new T.CylinderGeometry(.1, .1, .08, 16), wall, x, GROUND + .66, z)); top(.12, .23, x, .69, z); }
    for (const x of [-.9, .9]) for (const z of [-.82, .46]) {
      g.add(mesh(new T.CylinderGeometry(.045, .06, .95, 14), wall, x, GROUND + .57, z));
      for (const y of [.5, .8]) g.add(mesh(new T.CylinderGeometry(.075, .06, .035, 14), wall, x, GROUND + y, z)); top(.066, .15, x, 1.05, z);
    }
    for (const side of [1, -1]) {
      const z = side > 0 ? .204 : -.704, a = (w, h, x, y, zz = z) => { const m = mesh(arch(w, h), glow, x, GROUND + y, zz); if (side < 0) m.rotation.y = Math.PI; g.add(m); };
      a(.27, .46, 0, .11); for (const x of [-.34, .34]) for (const y of [.12, .37]) for (const dx of [-.09, .09]) a(.1, .19, x + dx, y, side > 0 ? .154 : -.654);
    }
    cube(.24, .02, .62, 0, .0, .98, std('#2f7fb0', { roughness: .1, metalness: .2 }));
    const bush = std('#2b7a55', { flatShading: true });
    for (const x of [-.24, .24]) for (let i = 0; i < 4; i++) g.add(mesh(new T.ConeGeometry(.05, .19, 7), bush, x, GROUND + .095, .74 + i * .16));
  },
};

/* ---------- what a wish floats as; each is about one unit tall ---------- */
function lanternGeo(colour) {
  const g = lathe([[.21, -.5], [.25, -.42], [.34, -.1], [.41, .2], [.39, .36], [.27, .47], [.1, .51], [.002, .515]], 24), p = g.attributes.position;
  const c = new T.Color(colour), hot = new T.Color('#fff3c8'), out = [], v = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + .5, a = Math.atan2(p.getZ(i), p.getX(i));
    v.copy(c).lerp(hot, Math.max(0, .85 - y * 1.25)).multiplyScalar((1.18 - y * .42) * (Math.round(a / Math.PI * 12) % 3 ? 1 : .84)); out.push(v.r, v.g, v.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(out, 3)); return g;
}
const starGeo = (() => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .22 : .46; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .045, bevelThickness: .06, bevelSegments: 3 }); g.translate(0, 0, -.05); return g; })();
const kiteGeo = (() => { const g = new T.BufferGeometry(); const a = [0, .5, 0], b = [.36, .12, 0], c = [0, -.42, 0], d = [-.36, .12, 0], m = [0, .12, .09]; g.setAttribute('position', new T.Float32BufferAttribute([a, d, m, a, m, b, d, c, m, m, c, b].flat(2), 3)); g.computeVertexNormals(); return g; })();
const curve = (pts, r) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 20, r, 5);
const tailGeo = curve([[0, -.42, 0], [.09, -.56, .02], [-.07, -.7, 0], [.05, -.86, .02]], .011), stringGeo = curve([[0, -.38, 0], [.05, -.52, .02], [-.04, -.66, 0], [.02, -.82, 0]], .008);
const balloonGeo = lathe([[.002, -.36], [.05, -.35], [.04, -.31], [.18, -.2], [.33, .02], [.38, .2], [.34, .37], [.2, .48], [.002, .515]], 28);
const ringGeo = new T.TorusGeometry(.215, .017, 8, 28).rotateX(Math.PI / 2);
const cream = new T.MeshBasicMaterial({ color: '#fff1cf' }), iron = std('#4a2b1a'), flame = lit('#fffbe0', 1.6), flameGeo = new T.SphereGeometry(.085, 12, 10).scale(1, 1.5, 1).translate(0, -.36, 0);
const made = new Map();
const cached = (key, make) => made.get(key) || (made.set(key, make()), made.get(key));
const glowTex = canvasTexture(128, 128, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffffff88'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, w, w); });

function makeLight(shape, colour, dim) {
  const g = new T.Group(), k = dim ? .42 : 1, key = shape + colour + dim;
  const solid = e => cached(key, () => std(new T.Color(colour).multiplyScalar(k), { emissive: colour, emissiveIntensity: dim ? .05 : e, roughness: .35, side: T.DoubleSide, flatShading: shape === 'kite' }));
  if (shape === 'star') g.add(new T.Mesh(starGeo, solid(.5)));
  else if (shape === 'kite') g.add(new T.Mesh(kiteGeo, solid(.42)), new T.Mesh(tailGeo, cream));
  else if (shape === 'balloon') g.add(new T.Mesh(balloonGeo, solid(.3)), new T.Mesh(stringGeo, cream));
  else {
    g.add(new T.Mesh(cached('geo' + colour, () => lanternGeo(colour)), cached(key, () => new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, color: new T.Color(k, k, k) }))), new T.Mesh(ringGeo, iron));
    if (!dim) g.add(new T.Mesh(flameGeo, flame));
  }
  if (!dim) { const s = new T.Sprite(cached('glow' + colour, () => new T.SpriteMaterial({ map: glowTex, color: colour, transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending }))); s.scale.setScalar(2.1); g.add(s); }
  return g;
}

/* Well-spread places in the upper part of the ball. Order never changes, so old wishes stay put as new ones arrive. */
const SPOTS = (() => {
  const r = seeded(23), out = [];
  for (let i = 0; i < 40; i++) {
    let best, far = -1;
    for (let c = 0; c < 60; c++) {
      const y = .02 + r() * 1.42, a = r() * 6.283, d = Math.sqrt(r()) * Math.sqrt(1.6 * 1.6 - y * y), p = new T.Vector3(Math.cos(a) * d, y, Math.sin(a) * d);
      const near = out.length ? Math.min(...out.map(o => o.distanceTo(p))) : 2 - p.distanceTo(new T.Vector3(0, .75, .7));
      if (near > far) { far = near; best = p; }
    }
    out.push(best);
  }
  return out;
})();

window.createGlobe = function createGlobe(canvas, labels) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = .92;
  let ratio = Math.min(devicePixelRatio || 1, 2);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, .1, 60), world = new T.Group(), root = new T.Group();
  scene.add(root); root.add(world);

  // soft studio reflections, built once
  const studio = new T.Scene(); studio.background = new T.Color('#1b2040');
  for (const [x, y, z, w, h, c] of [[-4, 5, 3, 3, 4, '#fff4dd'], [5, 3, 2, 2, 4, '#9db8ff'], [0, 6, -4, 6, 2, '#ffd0c0']]) { const m = mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(5), side: T.DoubleSide }), x, y, z); m.lookAt(0, 0, 0); studio.add(m); }
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(studio, .04).texture; scene.environmentIntensity = .55; pm.dispose();
  const hemi = new T.HemisphereLight('#dfe6ff', '#5a4060', 1.1), sun = new T.DirectionalLight('#fff', 1.9); sun.position.set(-3, 5, 4); scene.add(hemi, sun);

  const sky = new T.ShaderMaterial({ ...skyShader, side: T.BackSide, uniforms: { top: { value: rgb('#000000') }, mid: { value: rgb('#000000') }, low: { value: rgb('#000000') }, t: { value: 0 }, mode: { value: 0 }, k: { value: 1 } } });
  world.add(new T.Mesh(new T.SphereGeometry(R * .985, 64, 48), sky));
  const glass = new T.Mesh(new T.SphereGeometry(R, 64, 48), new T.ShaderMaterial({ ...glassShader, transparent: true, depthWrite: false, uniforms: { tint: { value: rgb('#a9c4ff') } } })); glass.renderOrder = 10; world.add(glass);

  // earth filling the bottom of the ball
  const cut = []; for (let i = 0; i <= 14; i++) { const a = -Math.PI / 2 + (Math.asin(GROUND / R) + Math.PI / 2) * i / 14; cut.push([Math.max(.001, Math.cos(a) * R * .975), Math.sin(a) * R * .975]); } cut.push([1.2, GROUND + .012], [.001, GROUND + .02]);
  const soil = std('#33406f', { roughness: .95 }); world.add(new T.Mesh(lathe(cut, 56), soil));

  const wood = std('#8e1f1a', { roughness: .32 }), brass = std('#d9a441', { metalness: .9, roughness: .28 });
  world.add(new T.Mesh(lathe([[.001, -2.72], [1.78, -2.72], [1.84, -2.68], [1.84, -2.58], [1.7, -2.5], [1.64, -1.98], [1.5, -1.84], [1.42, -1.62], [1.2, -1.56]], 72), wood));
  for (const [r, y, w] of [[1.44, -1.63, .05], [1.76, -2.54, .035]]) world.add(mesh(new T.TorusGeometry(r, w, 12, 72).rotateX(Math.PI / 2), brass, 0, y, 0));
  let plateName = null;
  const plateCanvas = document.createElement('canvas'); plateCanvas.width = 1024; plateCanvas.height = 236;
  const plateTex = new T.CanvasTexture(plateCanvas); plateTex.colorSpace = T.SRGBColorSpace; plateTex.anisotropy = 8;
  const plate = mesh(new T.CylinderGeometry(1.668, 1.708, .4, 40, 1, true, -.52, 1.04), std('#ffffff', { map: plateTex, metalness: .35, roughness: .4 }), 0, -2.235, 0); world.add(plate);
  async function engrave(name) {
    if (name === plateName) return; plateName = name;
    try { await Promise.all([document.fonts.load('100px Shrikhand', name), document.fonts.load('700 100px Mukta', name)]); } catch {}
    if (name !== plateName) return;
    const x = plateCanvas.getContext('2d'), W = 1024, H = 236, g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#e9bd5e'); g.addColorStop(.5, '#fbe3a0'); g.addColorStop(1, '#d9a441');
    x.fillStyle = g; x.fillRect(0, 0, W, H); x.strokeStyle = '#6b3d12'; x.lineWidth = 6; x.strokeRect(16, 16, W - 32, H - 32);
    let s = 150; do { x.font = `${s}px Shrikhand, Mukta, sans-serif`; s -= 6; } while (x.measureText(name).width > W - 110 && s > 40);
    x.fillStyle = '#4a230a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, W / 2, H / 2 + 8); plateTex.needsUpdate = true;
  }

  const moon = mesh(new T.SphereGeometry(.17, 24, 18), lit('#fff0c4', 1.15), -.95, 1.12, -.85), halo = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: '#ffe9b0', transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending })); halo.scale.setScalar(1.2); moon.add(halo); world.add(moon);
  const floor = mesh(new T.PlaneGeometry(6.6, 6.6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTexture(256, 256, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, w * .12, w / 2, w / 2, w / 2); g.addColorStop(0, '#0b1233a0'); g.addColorStop(.42, '#0b12334d'); g.addColorStop(1, '#0b123300'); x.fillStyle = g; x.fillRect(0, 0, w, w); }) }), 0, -2.73, 0); root.add(floor);

  // glitter: rests low, swirls when the ball is shaken; falls as snow in the snow sky
  const N = 340, gp = new Float32Array(N * 3), gv = new Float32Array(N * 3), dust = new T.BufferGeometry(); dust.setAttribute('position', new T.BufferAttribute(gp, 3));
  for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * 1.6; gp[i * 3] = Math.cos(a) * d; gp[i * 3 + 1] = GROUND + .03 + Math.random() * 1.6; gp[i * 3 + 2] = Math.sin(a) * d; }
  const dustMat = new T.PointsMaterial({ size: .034, map: glowTex, color: '#ffe3a0', transparent: true, depthWrite: false, blending: T.AdditiveBlending }); world.add(new T.Points(dust, dustMat));
  function moveDust(dt, spin) {
    const snow = theme === 'snow';
    for (let i = 0; i < N; i++) {
      const j = i * 3, x = gp[j], z = gp[j + 2];
      gv[j] += (-z * spin * 1.1 + (Math.random() - .5) * Math.abs(spin) * 3) * dt; gv[j + 2] += (x * spin * 1.1 + (Math.random() - .5) * Math.abs(spin) * 3) * dt; gv[j + 1] += (Math.abs(spin) * (.4 + Math.random()) * .55 - (snow ? .16 : .3)) * dt;
      for (let c = 0; c < 3; c++) { gv[j + c] *= 1 - Math.min(1, dt * 1.6); gp[j + c] += gv[j + c] * dt; }
      const l = Math.hypot(gp[j], gp[j + 1], gp[j + 2]); if (l > 1.86) for (let c = 0; c < 3; c++) gp[j + c] *= 1.86 / l;
      if (gp[j + 1] < GROUND + .03) { gp[j + 1] = GROUND + .03; if (snow) { const a = Math.random() * 6.283, d = Math.random() * 1.1; gp[j] = Math.cos(a) * d; gp[j + 1] = 1.35; gp[j + 2] = Math.sin(a) * d; } }
    }
    dust.attributes.position.needsUpdate = true;
  }

  /* ---------- state ---------- */
  let theme = '', place = '', placeGroup = null, placeTick = null, placeBorn = 0, shape = '', time = 0;
  let items = [], own = null, kick = 0, yaw = -.35, pitch = .1, vy = 0, idle = 0, target = { gx: .5, gy: .5, px: 400 }, now = null;
  const goal = { top: new T.Vector3(), mid: new T.Vector3(), low: new T.Vector3() };

  function setDesign(a, b) {
    if (a !== theme) {
      const [top, mid, low, ground, base, light, mode] = THEMES[a], first = !theme; theme = a;
      goal.top = rgb(top); goal.mid = rgb(mid); goal.low = rgb(low);
      if (first) for (const c of ['top', 'mid', 'low']) sky.uniforms[c].value.copy(goal[c]);
      sky.uniforms.mode.value = mode; sky.uniforms.k.value = 0;
      soil.color.set(ground); wood.color.set(base); sun.color.set(light); dustMat.color.set(a === 'snow' ? '#ffffff' : '#ffe3a0'); dustMat.size = a === 'snow' ? .06 : .034; kick = Math.max(kick, first ? 0 : 3);
    }
    if (b !== place) {
      place = b; if (placeGroup) { world.remove(placeGroup); placeGroup.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); }
      placeGroup = new T.Group(); placeTick = PLACE[b](placeGroup, theme) || null; placeGroup.position.y = 0; world.add(placeGroup); placeBorn = time;
    }
  }
  const drop = l => { l.g.parent?.remove(l.g); l.label?.remove(); };
  function addLight(spec, parent) {
    const l = { ...spec, g: makeLight(shape, spec.hex, spec.dim), phase: Math.random() * 6.28, born: time + (spec.delay || 0), pos: new T.Vector3(), from: null };
    l.key = [shape, spec.hex, !!spec.dim].join(); parent.add(l.g);
    if (spec.name) { l.label = document.createElement('b'); l.label.textContent = spec.name; labels.append(l.label); }
    return l;
  }
  /* next.items: oldest first, [{ id, name, hex, dim }] */
  function set(next) {
    const [a, b, c] = next.design, enter = next.enter, changed = c !== shape; shape = c; setDesign(a, b); engrave(next.name || `${new Date().getMonth() === 11 ? new Date().getFullYear() + 1 : new Date().getFullYear()}`);
    const list = next.items.slice(-40), size = .5 * Math.min(1, Math.cbrt(9 / Math.max(1, list.length)));
    const keep = !enter && !changed && items.length === list.length && items.every((l, i) => l.hex === list[i].hex && l.name === list[i].name && !!l.dim === !!list[i].dim);
    if (!keep) {
      const before = items.length; items.forEach(drop);
      items = list.map((s, i) => { const l = addLight({ ...s, delay: enter ? .25 + i * .07 : i >= before && before ? 0 : -9 }, world); l.pos.copy(SPOTS[i]); return l; });
      if (changed && !enter) items.forEach((l, i) => { l.born = time + i * .03; });
    }
    items.forEach(l => { l.size = size * (l.id === next.focus ? 1.5 : 1); l.path = null; l.g.visible = true; });
    if (own && (!next.own || own.hex !== next.own.hex || own.name !== next.own.name || own.key.split(',')[0] !== shape)) { const hop = next.own && own.hex !== next.own.hex; drop(own); own = null; if (next.own) own = Object.assign(addLight({ ...next.own, delay: hop ? 0 : -9 }, root), { size: .95 }); }
    else if (!own && next.own) own = Object.assign(addLight({ ...next.own, delay: .5 }, root), { size: .95 });
    if (own) own.pos.set(1.62, -1.02, 1.75);
    api.tapped = next.onTap; many = list.length > 9; focus = next.focus ?? null;
  }
  let many = false, focus = null;

  const v = new T.Vector3();
  const project = o => { o.getWorldPosition(v).project(camera); return [(v.x + 1) / 2 * canvas.clientWidth, (1 - v.y) / 2 * canvas.clientHeight]; };
  function drawLights(dt) {
    for (const l of own ? [...items, own] : items) {
      const age = time - l.born, k = calm ? 1 : clamp(age / (l.arc ? 2.3 : 1.1), 0, 1), e = ease(k), bob = calm ? 0 : Math.sin(time * .9 + l.phase) * .05;
      if (l.path) { const q = clamp((time - l.path.t) / l.path.d, 0, 1); l.g.position.lerpVectors(l.path.a, l.path.b, q * q * (3 - 2 * q)); l.g.scale.setScalar(l.size * (1 + q * .9)); }
      else if (l.arc) {           // flies in over the top of the ball
        const [p0, p1, p2] = l.arc, m = 1 - e; l.g.position.set(0, 0, 0).addScaledVector(p0, m * m).addScaledVector(p1, 2 * m * e).addScaledVector(l.pos, e * e); l.g.scale.setScalar(p2 + (l.size - p2) * e); if (k >= 1) l.arc = null;
      } else { l.g.position.copy(l.pos); l.g.position.y += bob - (1 - e) * .9; l.g.scale.setScalar(Math.max(.001, l.size * e)); }
      const face = l === own ? 0 : -yaw; l.g.rotation.set(0, shape === 'star' || shape === 'kite' ? face + Math.sin(time * .5 + l.phase) * .5 : time * .15 + l.phase, calm ? 0 : Math.sin(time * .8 + l.phase) * .09);
      if (l.label) {
        l.g.getWorldPosition(v); const depth = v.z, front = l === own || l.id === focus || hover === l || (!many && focus === null && depth > -.55);
        const unit = l.size * .5; v.y -= unit * (shape === 'balloon' || shape === 'kite' ? 1.75 : 1.12); v.project(camera);
        l.label.style.transform = `translate(-50%,0) translate(${((v.x + 1) / 2 * canvas.clientWidth).toFixed(1)}px,${((1 - v.y) / 2 * canvas.clientHeight + 3).toFixed(1)}px)`;
        l.label.style.opacity = front && k > .7 && !l.path ? clamp(.75 + depth * .5, .35, 1) : 0;
      }
    }
  }

  /* ---------- pointer: drag to turn, tap to pick ---------- */
  const ray = new T.Raycaster(), hitBall = new T.Sphere(new T.Vector3(), 1); let drag = null, hover = null;
  function pick(e) {
    const b = canvas.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera);
    let best = null, near = 1e9;
    for (const l of own ? [...items, own] : items) { l.g.getWorldPosition(hitBall.center); hitBall.radius = l.size * .68; const p = ray.ray.intersectSphere(hitBall, new T.Vector3()); if (p) { const d = p.distanceTo(ray.ray.origin); if (d < near) { near = d; best = l; } } }
    return best;
  }
  const onBall = e => { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera); return ray.ray.intersectsSphere(new T.Sphere(new T.Vector3(0, -.3, 0), 2.5)); };
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, moved: 0, ball: onBall(e) }; if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!drag) { if (e.pointerType === 'mouse') { hover = pick(e); canvas.style.cursor = hover ? 'pointer' : 'grab'; } return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    vy = dx * .0062; yaw += vy; pitch = clamp(pitch + dy * .003, -.12, .5); kick = Math.min(9, kick + Math.abs(dx) * .035); idle = 0; canvas.style.cursor = 'grabbing';
  });
  const release = e => { if (!drag) return; const d = drag; drag = null; canvas.style.cursor = 'grab'; if (e.type === 'pointerup' && d.moved < 8) { const l = pick(e); hover = l; if (l) { kick = Math.max(kick, 2.5); api.tapped?.(l); } else if (d.ball) { kick = 9; api.tapped?.(null); } else api.missed?.(e); } };
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);

  /* ---------- frame ---------- */
  function resize() { renderer.setPixelRatio(ratio); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); }
  new ResizeObserver(resize).observe(canvas); resize();
  let last = performance.now(), slow = 0, frames = 0;
  function frame(ms) {
    requestAnimationFrame(frame);
    const raw = (ms - last) / 1000, dt = Math.min(raw, .05); last = ms; time += dt; frames++;
    if (raw < .3) slow += raw; if (frames === 50) { if (slow / 50 > .03 && ratio > .8) { ratio = Math.max(.75, ratio * .7); resize(); } slow = 0; frames = 0; }   // ease off on slow phones
    const W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
    if (!now) now = { ...target }; for (const k of ['gx', 'gy', 'px']) now[k] += (target[k] - now[k]) * Math.min(1, dt * 4.5);
    camera.aspect = W / H; const dist = 4.9 * H / now.px / (2 * Math.tan(camera.fov * Math.PI / 360)) + 1;
    camera.position.set(0, -.36 + Math.sin(pitch) * dist, Math.cos(pitch) * dist); camera.lookAt(0, -.36, 0); camera.setViewOffset(W, H, (.5 - now.gx) * W, (.5 - now.gy) * H, W, H);
    idle += dt; if (!drag) { vy *= Math.exp(-dt * 2.6); yaw += vy; if (!calm && idle > 2.5) yaw += (Math.sin(time * .22) * .42 - ((yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) + Math.PI) * dt * .5; }
    world.rotation.y = yaw; kick *= Math.exp(-dt * .9); world.rotation.z = calm ? 0 : Math.sin(time * 26) * Math.max(0, kick - 6.5) * .006;
    sky.uniforms.t.value = calm ? 0 : time; sky.uniforms.k.value += (1 - sky.uniforms.k.value) * dt * 1.6; for (const c of ['top', 'mid', 'low']) sky.uniforms[c].value.lerp(goal[c], Math.min(1, dt * 3.5));
    if (!calm) { moveDust(dt, kick * (vy < 0 ? -1 : 1)); placeTick?.(time); }
    if (placeGroup) { const k = calm ? 1 : clamp((time - placeBorn) / .9, 0, 1), s = k >= 1 ? 1 : 1 + Math.pow(2, -9 * k) * Math.sin((k * 9 - .75) * 2.1) ; placeGroup.scale.y = Math.max(.01, s); placeGroup.position.y = GROUND * (1 - placeGroup.scale.y); }
    root.position.y = calm ? 0 : Math.sin(time * .7) * .03; camera.updateMatrixWorld(); root.updateMatrixWorld(true); drawLights(dt); renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  const api = {
    set, tapped: null, missed: null,
    /* Where the ball sits: centre as a fraction of the canvas, and its height in pixels. */
    frame(gx, gy, px, snap) { target = { gx, gy, px }; if (snap) now = { ...target }; },
    shake(k = 9) { kick = k; },
    /* The newest light arrives from in front of the ball. */
    arrive(count = 1) {
      if (calm) return;
      items.slice(-count).forEach((l, i) => { const p = new T.Vector3(1.62, -1.02, 1.75).applyAxisAngle(new T.Vector3(0, 1, 0), -yaw); l.arc = [p, new T.Vector3(p.x * .7, 4.1, p.z * .7), .95]; l.born = time + i * .4; });
    },
    at(id) { const l = [...items, own].find(l => l && l.id === id); return l ? project(l.g) : [canvas.clientWidth / 2, canvas.clientHeight / 2]; },
    /* Sends one light up through the top of the ball. */
    launch(id, seconds) { const l = items.find(l => l.id === id); if (!l) return; l.path = { a: l.g.position.clone(), b: new T.Vector3(0, 3.05, 0), t: time, d: seconds }; kick = 6; setTimeout(() => { l.g.visible = false; }, seconds * 1000); },
  };
  return api;
};
