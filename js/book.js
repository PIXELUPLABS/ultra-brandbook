/* The book itself: 32 leaves that settle in two stacks and bend as they turn.
   Leaf 0 is the front cover, leaves 1 to 30 carry pages 1 to 60, leaf 31 is the back cover.
   Everything runs on the clock it is given, so a film can step it frame by frame. */
import * as THREE from "./three.module.min.js";

export const LEAVES = 32, W = 2.97, H = 2.1;
const TH = 0.0026, T = LEAVES * TH;
const EDGE = ["#000000", "#0c0d01", "#c9e70e", "#ecede1", "#ecede1", "#ecede1", "#71726c", "#454f04", "#020200", "#ecede1", "#ecede1", "#ecede1", "#ebece0", "#ecede1", "#ecede1", "#ecede1", "#ecede1", "#859909", "#020200", "#ecede1", "#acadaa", "#ecede1", "#efefe9", "#ecede1", "#5c5c57", "#ecede1", "#d0ef0e", "#5a5a5a", "#020200", "#ecede1", "#ecede1", "#ecede1", "#ecede1", "#ecede1", "#ecede1", "#b5d00c", "#020200", "#ecede1", "#141413", "#ecede1", "#ecede1", "#ecede1", "#141413", "#ecede1", "#020200", "#ecede1", "#ecede1", "#3e3b37", "#020200", "#262626", "#161809", "#848482", "#525251", "#0d0d0d", "#ecede1", "#000000", "#000000", "#000000", "#000000", "#000000"];   // colour each page bleeds onto the fore-edge
export const NAMES = {1:"Half title",2:"Rack pattern",3:"Foreword",4:"Using this book",5:"Contents",6:"Overview",7:"Positioning",8:"The mark",9:"Logo",10:"The logo",11:"The mark",12:"Mark story",13:"Construction",14:"Clearspace",15:"Scalability",16:"Colourways",17:"Incorrect usage",18:"Bars",19:"Colour",20:"Brand palette",21:"Neutrals and surfaces",22:"Colour in print",23:"Colour in use",24:"Proportion",25:"Principles",26:"Contrast",27:"Lime match sheet",28:"Ultra.sh letters",29:"Typography",30:"Bounded",31:"Geist",32:"Geist Mono",33:"Type setting",34:"Headline treatments",35:"Fallback fonts",36:"Rack pattern, Lime",37:"Graphic system",38:"Rack pattern",39:"Glyph set",40:"Line art",41:"Data visualisation",42:"Imagery",43:"Layout and grid",44:"Voice statement",45:"Voice",46:"How Ultra sounds",47:"Words we use",48:"Office glazing",49:"Ultra in action",50:"Signage",51:"Environments",52:"Objects",53:"Apparel",54:"Stationery",55:"Social banners",56:"Posters",57:"Posters",58:"Posters",59:"Posters",60:"Colophon"};
const faceFront = i => i === 0 ? "front" : i === 31 ? "" : String(2 * i - 1).padStart(2, "0");
const faceBack = i => i === 31 ? "back" : i === 0 ? "" : String(2 * i).padStart(2, "0");
export const FACES = ["front", ...Array.from({length: 60}, (_, i) => String(i + 1).padStart(2, "0")), "back"];

export function createBook(renderer, onload) {
  /* rig: turns in the studio. book: slides so the object stays centred as it opens. */
  const rig = new THREE.Group(), book = new THREE.Group(); rig.rotation.order = "YXZ"; rig.add(book);

  /* ---------- textures: a small sheet first, then each full page as it is needed ---------- */
  const cache = new Map(), busy = new Map(), mid = new Map(), late = [], aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  let sheet = null, strict = false;
  const setup = t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const dot = (...c) => { const t = setup(new THREE.DataTexture(new Uint8Array([...c, 255]), 1, 1)); t.needsUpdate = true; return t; };
  const paper = dot(246, 246, 242), black = dot(10, 10, 10);
  async function image(url) {
    const b = await (await fetch(url)).blob(), u = URL.createObjectURL(b), im = new Image();
    im.src = u; await im.decode(); URL.revokeObjectURL(u); return im;
  }
  function small(name) {
    if (mid.has(name)) return mid.get(name);
    const c = document.createElement("canvas"); c.width = 160; c.height = 113;
    const k = FACES.indexOf(name), x = c.getContext("2d");
    if (sheet) x.drawImage(sheet, k % 8 * 160, (k >> 3) * 113, 160, 113, 0, 0, 160, 113); else { x.fillStyle = "#ECEDE1"; x.fillRect(0, 0, 160, 113); }
    return c;
  }
  function tex(name) {
    if (!name) return black;
    let e = cache.get(name);
    if (e) { cache.delete(name); cache.set(name, e); return e; }
    e = setup(new THREE.Texture(small(name))); e.name = name; e.needsUpdate = true; cache.set(name, e);
    const job = image(`p/${name}.jpg`).then(im => { if (cache.get(name) !== e) return; const swap = () => { if (cache.get(name) === e) { e.dispose(); e.image = im; e.needsUpdate = true; onload(); } }; strict ? swap() : late.push(swap); }).catch(() => {}).finally(() => { if (busy.get(name) === job) busy.delete(name); });   // a newer load of the same page keeps its place
    busy.set(name, job);
    return e;
  }
  const mat = side => new THREE.MeshStandardMaterial({roughness: .86, side: side || THREE.FrontSide, shadowSide: THREE.DoubleSide, map: paper, fog: false});
  const satin = (m, on) => { m.material.roughness = on ? .62 : .95; };
  const put = (m, name) => { m.material.map = tex(name); m.name = name; satin(m, name === "front" || name === "back" || !name); m.material.needsUpdate = true; };
  function trim() {
    const used = new Set([L.top, R.top, L.under, R.under, ...flips.flatMap(f => [f.a, f.b])].map(m => m.name));
    for (const [n, e] of cache) { if (cache.size <= 20) break; if (!used.has(n)) { e.dispose(); cache.delete(n); } }
  }

  /* ---------- fore-edge: one line per leaf, in the colour that bleeds off it ---------- */
  const ec = document.createElement("canvas"); ec.width = 4; ec.height = LEAVES * 8;
  { const x = ec.getContext("2d");
    for (let i = 0; i < LEAVES; i++) { const cover = i === 0 || i === 31, a = cover ? "#111" : EDGE[2 * i - 2], b = cover ? "#111" : EDGE[2 * i - 1];
      x.fillStyle = a; x.fillRect(0, i * 8, 4, 2); x.fillStyle = cover ? "#1b1b1a" : "#f3f3ee"; x.fillRect(0, i * 8 + 2, 4, 4); x.fillStyle = b; x.fillRect(0, i * 8 + 6, 4, 2); } }
  const edgeTex = setup(new THREE.CanvasTexture(ec)); edgeTex.flipY = false;
  const white = document.createElement("canvas"); white.width = 4; white.height = LEAVES * 8;
  { const x = white.getContext("2d"); for (let i = 0; i < LEAVES; i++) { x.fillStyle = "#f1f1ec"; x.fillRect(0, i * 8, 4, 8); x.fillStyle = "#cfcfc7"; x.fillRect(0, i * 8 + 6, 4, 2); } }
  const whiteTex = setup(new THREE.CanvasTexture(white)); whiteTex.flipY = false;

  /* ---------- a settled stack of leaves on one side of the spine ---------- */
  const N = 40, rest = (x, h, o) => h * (1 - o * Math.exp(-x * 8)) + .022 * o * Math.sin(Math.PI * Math.min(1, x / W)) * Math.min(1, h / (4 * TH));
  function stack(dir) {
    const g = new THREE.Group(); book.add(g);
    const make = (n, idx, m) => { const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); q.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2)); q.setIndex(idx); const s = new THREE.Mesh(q, m); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; g.add(s); return s; };
    const strip = (n, off, flip) => { const a = []; for (let i = 0; i < n; i++) { const p = off + i * 2; flip ? a.push(p, p + 1, p + 2, p + 2, p + 1, p + 3) : a.push(p, p + 2, p + 1, p + 2, p + 3, p + 1); } return a; };
    const top = make((N + 1) * 2, strip(N, 0, dir < 0), mat());
    const sides = make((N + 1) * 4, [...strip(N, 0, dir < 0), ...strip(N, (N + 1) * 2, dir > 0)], mat(THREE.DoubleSide)); sides.material.map = whiteTex;
    const outer = make(4, [0, 1, 2, 2, 1, 3], mat(THREE.DoubleSide)); outer.material.map = edgeTex;
    const under = make(4, [0, 1, 2, 2, 1, 3], mat(THREE.DoubleSide)); under.castShadow = true;
    const set = (h, o, s, first, count) => {
      g.visible = h > TH * .3; if (!g.visible) return;
      const P = top.geometry.attributes.position, U = top.geometry.attributes.uv, S = sides.geometry.attributes.position, SU = sides.geometry.attributes.uv, len = W + s;
      const v0 = first / LEAVES, v1 = (first + count) / LEAVES, vt = dir > 0 ? v0 : v1, vb = dir > 0 ? v1 : v0;
      for (let i = 0; i <= N; i++) {
        const f = Math.pow(i / N, 1.6), x = f * len, z = rest(x, h, o), u = dir > 0 ? f : 1 - f;
        P.setXYZ(i * 2, dir * x, -H / 2, z); P.setXYZ(i * 2 + 1, dir * x, H / 2, z); U.setXY(i * 2, u, 0); U.setXY(i * 2 + 1, u, 1);
        for (const [k, y] of [[0, -H / 2], [(N + 1) * 2, H / 2]]) { S.setXYZ(k + i * 2, dir * x, y, 0); S.setXYZ(k + i * 2 + 1, dir * x, y, z); SU.setXY(k + i * 2, f, vb); SU.setXY(k + i * 2 + 1, f, vt); }
      }
      const zt = rest(len, h, o), O = outer.geometry.attributes.position, OU = outer.geometry.attributes.uv, B = under.geometry.attributes.position, BU = under.geometry.attributes.uv;
      [[-H / 2, 0, vb], [H / 2, 0, vb], [-H / 2, zt, vt], [H / 2, zt, vt]].forEach(([y, z, v], i) => { O.setXYZ(i, dir * len, y, z); OU.setXY(i, i & 1, v); });
      [[s, -H / 2], [s, H / 2], [len, -H / 2], [len, H / 2]].forEach(([x, y], i) => { B.setXYZ(i, dir * x, y, -.0015); const outerEdge = i > 1; BU.setXY(i, dir > 0 ? (outerEdge ? 0 : 1) : (outerEdge ? 1 : 0), i & 1); });
      for (const m of [top, sides, outer, under]) { m.geometry.attributes.position.needsUpdate = m.geometry.attributes.uv.needsUpdate = true; m.geometry.computeVertexNormals(); }
    };
    return {top, under, set, g};
  }
  const L = stack(-1), R = stack(1);
  put(L.under, "front"); put(R.under, "back");

  /* ---------- spine ---------- */
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
  sg.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 0, 1, 1]), 2)); sg.setIndex([0, 1, 2, 2, 1, 3]);
  const spine = new THREE.Mesh(sg, mat(THREE.BackSide)); spine.castShadow = true; spine.frustumCulled = false; book.add(spine);
  image("p/spine.jpg").then(im => { const t = setup(new THREE.Texture(im)); t.needsUpdate = true; spine.material.map = t; satin(spine, true); spine.material.needsUpdate = true; });
  /* the dark inside of the fold, so no background shows between two leaves */
  const fold = new THREE.Mesh(sg.clone(), new THREE.MeshBasicMaterial({color: "#1b1b19", fog: false})); fold.frustumCulled = false; book.add(fold);
  function setSpine(t) {   // seen from outside only, so it never shows through the fold
    const mix = THREE.MathUtils.lerp, a = Math.min(1, t), z = Math.max(0, t - (LEAVES - 1));
    let bx = mix(0, T / 2, a), bz = 0, fx = mix(-.001, -T / 2, a), fz = mix(T, 0, a);
    if (z > 0) { bx = mix(T / 2, .001, z); bz = mix(0, T, z); fx = mix(-T / 2, .001, z); fz = 0; }
    const P = sg.attributes.position; [[bx, bz], [fx, fz]].forEach(([x, q], i) => { P.setXYZ(i * 2, x, -H / 2, q - .002); P.setXYZ(i * 2 + 1, x, H / 2, q - .002); });
    P.needsUpdate = true; sg.computeVertexNormals();
    const D = fold.geometry.attributes.position; D.copyArray(P.array); for (let i = 0; i < 4; i++) D.setZ(i, D.getZ(i) - .01); D.needsUpdate = true; fold.visible = t > .02 && t < LEAVES - .02;
  }

  /* ---------- a leaf in the air ---------- */
  const NX = N, NY = 6, flips = [];
  const pool = [];
  function leafMesh() {
    if (pool.length) return pool.pop();
    const mk = () => { const q = new THREE.PlaneGeometry(1, 1, NX, NY), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, Math.pow(i % (NX + 1) / NX, 1.6)); return q; };
    const a = new THREE.Mesh(mk(), mat()), b = new THREE.Mesh(a.geometry, mat(THREE.BackSide));
    b.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "vec4 sampledDiffuseColor = texture2D(map, vec2(1.0 - vMapUv.x, vMapUv.y)); diffuseColor *= sampledDiffuseColor;"); };
    a.castShadow = a.receiveShadow = b.receiveShadow = true; a.material.shadowSide = THREE.DoubleSide; a.frustumCulled = b.frustumCulled = false;
    const g = new THREE.Group(); g.add(a, b); return {g, a, b};
  }
  const ease = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  /* One leaf in the air. It rests on whichever stack is under it and never dips below that stack;
     a leaf that follows another can never swing past it. */
  function shape(f, lead, rank, count, o, s) {
    const stiff = f.i === 0 || f.i === 31, k = stiff ? .1 : .42, P = f.a.geometry.attributes.position, p = f.p, len = W + s, eps = .0035;
    const lift = Math.sin(Math.PI * p), Q = f.q || (f.q = new Float32Array((NX + 1) * (NY + 1))), up = eps * (count + 1) * (.35 + .65 * lift);
    const l = clamp((p - .35) / .65, 0, 1), land = 1 - l * l * (3 - 2 * l);      // covers hinge on the full block, not on the fold
    for (let r = 0; r <= NY; r++) {
      const yn = r / NY - .5; let x = 0, z = 0, was = 0;
      for (let c = 0; c <= NX; c++) {
        const u = Math.pow(c / NX, 1.6), n = r * (NX + 1) + c; let q = clamp((p + (stiff ? 0 : -.05) * yn * lift) * (1 + k) - k * (1 - u), 0, 1);
        if (lead) q = dir > 0 ? Math.min(q, lead.q[n]) : Math.max(q, lead.q[n]); Q[n] = q;
        const a = Math.PI * (q * q * (3 - 2 * q)), du = (u - was) * len; was = u;
        if (c) { x += Math.cos(a) * du; z += Math.sin(a) * du; } else { const right = .5 + .5 * Math.cos(a); x = -(.014 + .006 * (rank * right + (count - 1 - rank) * (1 - right))) * Math.cos(a) * Math.min(1, o * 5); }      // tuck the inner edge into the fold
        const side = clamp(.5 + x / (.24 * (1 - o) + 1e-4) + (o > .98 ? .5 : 0), 0, 1), sm = side * side * (3 - 2 * side), m = land + (sm - land) * o, ax = Math.abs(x), base = rest(ax, hL, o) * (1 - m) + rest(ax, hR, o) * m, off = rank * eps;
        P.setXYZ(n, x - Math.sin(a) * off, H / 2 - r / NY * H, Math.max(z, 0) + base + up + Math.cos(a) * off);
      }
    }
    P.needsUpdate = true; f.a.geometry.computeVertexNormals();
  }

  /* ---------- turning ---------- */
  let a = 0, b = 0, dir = 0, want = 0, hL = 0, hR = T, openT = 0, flipMs = 1000, gapMs = 125;
  put(L.top, ""); put(R.top, "front");
  const show = () => { if (b < LEAVES) put(R.top, faceFront(b)); if (a > 0) put(L.top, faceBack(a - 1)); };
  function begin(now) {
    if (flips.length || want === a) return;
    dir = Math.sign(want - a); const n = Math.abs(want - a), pick = [];
    const first = dir > 0 ? a : a - 1, last = dir > 0 ? want - 1 : want;
    if (n <= 5) for (let i = 0; i < n; i++) pick.push(first + dir * i);
    else for (let i = 0; i < 6; i++) pick.push(Math.round(first + (last - first) * i / 5));
    pick.forEach((i, j) => { const m = leafMesh(); put(m.a, faceFront(i)); put(m.b, faceBack(i)); book.add(m.g); m.g.visible = false; flips.push({...m, i, t0: now + j * gapMs, p: dir > 0 ? 0 : 1}); });
    if (dir > 0) { b = want; if (b < LEAVES) put(R.top, faceFront(b)); } else { b = a; a = want; if (a > 0) put(L.top, faceBack(a - 1)); }
  }
  function step(now) {
    if (late.length && (strict || !flips.length)) late.shift()();
    if (!flips.length) begin(now);
    if (!flips.length) return;
    for (const f of flips) { const q = ease(clamp((now - f.t0) / flipMs, 0, 1)); f.p = dir > 0 ? q : 1 - q; f.g.visible = true; }
    while (flips.length && now - flips[0].t0 >= flipMs) {
      const f = flips.shift(); drop(f);
      if (dir > 0) { put(L.top, f.b.name); a = flips.length ? flips[0].i : b; } else { put(R.top, f.a.name); b = flips.length ? flips[0].i + 1 : a; }
    }
    if (!flips.length) { a = b = dir > 0 ? b : a; trim(); warm(); begin(now); }
  }
  const drop = f => { book.remove(f.g); pool.push({g: f.g, a: f.a, b: f.b}); };
  function warm() { for (const i of [a, a + 1, a - 1, a - 2]) if (i >= 0 && i < LEAVES) { tex(faceFront(i)); tex(faceBack(i)); } }
  function lay(dt) {
    let t = a; if (flips.length) { const n = b - a; t = dir > 0 && a === 0 && n === 1 ? flips[0].p : a + flips.reduce((s, f) => s + f.p, 0) / flips.length * n; }
    const single = flips.find(f => f.i === 0), back = flips.find(f => f.i === 31);
    openT = single ? Math.max(single.p, t >= 1 ? 1 : 0) : t; if (back) openT = LEAVES - 1 + back.p; if (single && flips.length > 1) openT = single.p;
    const o = clamp(Math.min(openT, LEAVES - openT), 0, 1), k = 1 - Math.exp(-dt / 55), tl = a * TH, tr = (LEAVES - b) * TH;
    hL += (tl - hL) * k; hR += (tr - hR) * k; if (Math.abs(hL - tl) < 1e-5) hL = tl; if (Math.abs(hR - tr) < 1e-5) hR = tr;
    const s = T / 2 * o; L.set(hL, o, s, 0, a); R.set(hR, o, s, b, LEAVES - b); setSpine(openT);
    flips.forEach((f, j) => shape(f, j ? flips[j - 1] : null, dir > 0 ? flips.length - 1 - j : j, flips.length, o, s));
    const c = openT < 1 ? W / 2 * (1 - openT) : openT > LEAVES - 1 ? -W / 2 * (openT - LEAVES + 1) : 0; book.position.set(-c, 0, 0);
    return o;
  }

  return {
    rig, book, strict(on) { strict = on; if (on) while (late.length) late.shift()(); },
    get at() { return want; }, get settled() { return a; }, get moving() { return flips.length > 0 || want !== a || hL !== a * TH; }, get open() { return clamp(Math.min(openT, LEAVES - openT), 0, 1); },
    go(n) { want = clamp(n, 0, LEAVES); },
    speed(ms, gap) { flipMs = ms; gapMs = gap; },
    jump(n) { while (flips.length) drop(flips.pop()); a = b = want = clamp(n, 0, LEAVES); hL = a * TH; hR = (LEAVES - b) * TH; show(); lay(0); warm(); trim(); },
    tick(now, dt) { step(now); return lay(dt); },
    async ready() { for (let k = 0; k < 5; k++) { const need = [L.top, R.top, L.under, R.under, ...flips.flatMap(f => [f.a, f.b])].map(m => busy.get(m.name)).filter(Boolean); if (!need.length) return; await Promise.all(need); } },
    async load(progress) {
      sheet = await image("p/sheet.jpg").catch(() => null); let n = 0;
      const need = ["front", "back", "01", "02", "03", "04", "05"]; need.forEach(tex);
      await Promise.all(need.map(q => Promise.resolve(busy.get(q)).then(() => progress(++n / need.length))));
      // half-size copies of every page, so nothing is blurry while it is in the air
      const rest = FACES.slice(), worker = async () => { while (rest.length) { const q = rest.shift(), im = await image(`p/m/${q}.jpg`).catch(() => null); if (im) mid.set(q, im); } }; Promise.all([worker(), worker(), worker()]);
    }
  };
}
