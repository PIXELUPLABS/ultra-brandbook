/* Puts the book in its studio, runs the controls and makes the videos. */
import * as THREE from "./three.module.min.js";
import {createCard} from "./card.js";
import {createBook, LEAVES, W, H, NAMES, FACES} from "./book.js";
import {SETS, createStudio} from "./sets.js";
import {HOME, VIEWS, MOVES, FORMATS, pixels, takeFrom, encode, canEncode} from "./film.js";

const $ = id => document.getElementById(id), stage = $("stage"), view = $("view");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const CHAPTERS = [["Cover", 0, "front"], ["Introduction", 4, "07"], ["Logo", 5, "09"], ["Colour", 10, "19"], ["Typography", 15, "29"], ["Graphic system", 19, "37"], ["Voice", 23, "45"], ["In action", 25, "49"], ["Posters", 29, "57"], ["Back cover", 32, "back"]];
const KEY = "ultra-book-film", S = {set: "Gallery", plain: "#676767", move: "Reveal", format: "9:16", w: 1080, h: 1350, size: 1080, fps: 30, quality: 1, kind: "mp4", secs: 8, zoom: 100, line: "", mark: "both", card: true, safe: false};
try { const o = JSON.parse(localStorage.getItem(KEY)) || {}; for (const k in S) if (typeof o[k] === typeof S[k]) S[k] = o[k]; } catch {}
if (!SETS[S.set]) S.set = "Gallery"; if (!MOVES[S.move]) S.move = "Reveal"; if (!FORMATS[S.format]) S.format = "9:16";
if (!["none", "ultra", "pixelup", "both"].includes(S.mark)) S.mark = "both";
const CARD = 3.4, extra = () => S.card ? CARD : 0;      // seconds of end card after the movement
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

function plainViewer() {               // no WebGL: a simple row of pages
  const f = $("flat"); f.style.display = "flex"; stage.style.touchAction = "auto"; $("film").remove(); $("full").remove(); document.querySelector(".strip").remove(); $("track").style.visibility = "hidden"; $("toc").remove();
  f.innerHTML = FACES.map(n => `<img loading="lazy" src="p/${n}.jpg" alt="${n === "front" ? "Front cover" : n === "back" ? "Back cover" : "Page " + (+n)}">`).join("");
  $("where").innerHTML = "<b>All pages</b><span>This browser can't show 3D</span>";
  $("prev").onclick = () => f.scrollBy({left: -f.clientWidth * .8, behavior: "smooth"}); $("next").onclick = () => f.scrollBy({left: f.clientWidth * .8, behavior: "smooth"});
}
let renderer = null;
try { renderer = new THREE.WebGLRenderer({canvas: view, antialias: true, powerPreference: "high-performance"}); } catch { plainViewer(); }
if (renderer) start();

function start() {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .2, 220);
  scene.add(new THREE.AmbientLight(0xffffff, 1.8));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(-4, 8, 9.5); sun.target.position.set(0, 1.4, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -5, right: 5, top: 5, bottom: -5, near: 2, far: 24}); sun.shadow.radius = 5; sun.shadow.bias = -.0008; sun.shadow.normalBias = .014; scene.add(sun, sun.target);
  const studio = createStudio(renderer, scene), book = createBook(renderer, () => { dirty = true; }); scene.add(book.rig);
  let dirty = true;

  /* ---------- pose and camera ---------- */
  const v = {...HOME, yaw: -1.5, z: .8}, g = {...HOME}; let viewName = "Float", open = 0, size = 1, roomy = 0;
  function place(bob) {
    const y = Math.max(v.lift * 2.15, H / 2 * Math.abs(Math.cos(v.pitch)) * Math.min(1, v.lift * 6)) + .02;
    book.rig.rotation.set(v.pitch + bob * .012 * Math.cos(clock * .0009), v.yaw + bob * .02 * Math.sin(clock * .0007), 0); book.rig.position.y = y + bob * .035 * Math.sin(clock * .0013);
    const t = Math.tan(cam.fov * Math.PI / 360), half = W / 2 * (1 + open), sp = Math.abs(Math.sin(v.pitch + v.ce)), wide = half + .2, tall = H / 2 + .34;
    const d = (Math.max(wide / (t * cam.aspect), tall / t) + H / 2 * sp + half * Math.abs(Math.sin(v.yaw)) * .62) / (v.z * size);
    dist = d; const ty = y + v.y + roomy * .17 - (v.lift < .5 ? 0 : .02), ce = clamp(v.ce, .0, 1.45);
    cam.position.set(v.x, Math.max(.25, ty + d * Math.sin(ce)), d * Math.cos(ce)); cam.lookAt(v.x, ty, 0);
  }
  let dist = 9, clock = 0, bobK = 0;

  /* ---------- logo and text drawn on the picture ---------- */
  const hud = new THREE.Scene(), flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), hc = document.createElement("canvas"), hx = hc.getContext("2d");
  let filming = false, ht = null; const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({transparent: true, depthTest: false, depthWrite: false})); hud.add(quad);
  const picture = src => { const i = new Image(); i.onload = () => drawHud(); i.src = src; return i; }, logo = picture("logo.svg"), agency = picture("pixelup.svg");
  const inked = (img, w, h, ink) => { const k = document.createElement("canvas"); k.width = Math.round(w); k.height = Math.round(h); const q = k.getContext("2d"); q.drawImage(img, 0, 0, k.width, k.height); if (ink) { q.globalCompositeOperation = "source-in"; q.fillStyle = ink; q.fillRect(0, 0, k.width, k.height); } return k; };
  const card = createCard();
  function drawHud() {
    const w = view.width, h = view.height; if (!w) return; const tall = h / w > 1.6, m = Math.min(w, h), pad = Math.round(m * .062), dark = studio.tone === "dark";
    hc.width = w; hc.height = h; hx.clearRect(0, 0, w, h);
    const veil = (from, to, a) => { const q = hx.createLinearGradient(0, from, 0, to), n = dark ? "0,0,0" : studio.name === "Lime" ? "208,239,14" : "236,237,225"; for (let i = 0; i <= 8; i++) q.addColorStop(i / 8, `rgba(${n},${a * (1 - i / 8) ** 2})`); hx.fillStyle = q; hx.fillRect(0, Math.min(from, to), w, Math.abs(to - from)); };
    if (S.mark !== "none") veil(0, h * (tall ? .32 : .36), dark ? .82 : .45); if (S.line.trim()) veil(h, h * (tall ? .5 : .52), .85);
    const top = tall ? Math.round(h * .125) : pad, lh = m * .052, ph = m * .04, ink = dark ? "" : "#000";
    if (/ultra|both/.test(S.mark) && logo.width) hx.drawImage(inked(logo, lh * 626.2 / 128, lh, ink), pad, top);
    if (/pixelup|both/.test(S.mark) && agency.width) { const pw = ph * 200.4 / 25.31; hx.drawImage(inked(agency, pw, ph, ink), S.mark === "both" ? w - pad - pw : pad, top + (lh - ph) / 2); }
    const text = S.line.trim();
    if (text) { const fs = Math.round(m * .068); hx.font = `500 ${fs}px Geist, "Helvetica Neue", Arial, sans-serif`; hx.letterSpacing = `${-fs * .03}px`; hx.fillStyle = dark ? "#fff" : "#000"; hx.textBaseline = "alphabetic";
      const wrap = max => { const rows = [""]; for (const word of text.split(/\s+/)) { const n = rows.length - 1, t = rows[n] ? rows[n] + " " + word : word; if (rows[n] && hx.measureText(t).width > max) rows.push(word); else rows[n] = t; } return rows; };
      const max = w - pad * 2; let rows = wrap(Math.min(max, m * 1.05)); for (let k = m * .3; k < m * 1.05; k += m * .03) { const r = wrap(k); if (r.length === rows.length) { rows = r; break; } }   // even line lengths, no orphans
      const y = h - (tall ? Math.round(h * .215) : pad) - fs * .2; rows.forEach((r, i) => hx.fillText(r, pad, y - (rows.length - 1 - i) * fs * 1.08, max)); }
    if (ht) ht.dispose(); ht = new THREE.CanvasTexture(hc); ht.colorSpace = THREE.SRGBColorSpace; ht.generateMipmaps = false; ht.minFilter = THREE.LinearFilter; ht.premultiplyAlpha = true; quad.material.blending = THREE.CustomBlending; quad.material.blendSrc = THREE.OneFactor; quad.material.blendDst = THREE.OneMinusSrcAlphaFactor; quad.material.map = ht; quad.material.needsUpdate = true; if (filming) card.size(w, h); dirty = true;
  }
  Promise.all(['500 40px Geist', '360 40px "Archivo Expanded"'].map(f => document.fonts.load(f))).then(drawHud).catch(() => {});

  /* ---------- a moment in time ---------- */
  let clip = null, playing = false, ct = 0, fired = 0, rec = null, busy = false, homeLeaf = 0;
  const moves = {...MOVES};
  function loadClip() {
    const m = moves[S.move], d = S.secs, turns = typeof m.turns === "function" ? m.turns(d) : m.turns, from = m.from(homeLeaf);
    const ms = d * 1000; let slot = Infinity; turns.forEach(([t], i) => { slot = Math.min(slot, ((turns[i + 1]?.[0] ?? 1) - t) * ms); });
    clip = {m, d, turns, from, open: from > 0 && from < LEAVES, flip: m.real ? 1000 * d / m.real : Math.min(1200, slot * .62), gap: m.real ? 125 * d / m.real : Math.min(130, slot * .07)};
  }
  function rewind() { ct = 0; fired = 0; book.speed(clip.flip, clip.gap); book.jump(clip.from); }
  function advance(dt) {               // dt in ms; the same steps on screen and in the file
    clock += dt; const m = v;
    if (clip && playing) {
      ct += dt / 1000; const u = Math.min(1, ct / clip.d);
      while (fired < clip.turns.length && clip.turns[fired][0] <= u) book.go(clip.turns[fired++][1]);
      Object.assign(m, clip.m.pose(u, clip.open)); bobK = 0;
    } else {
      const k = calm ? 1 : 1 - Math.exp(-dt / 140); for (const n in g) { const e = g[n] - v[n]; if (Math.abs(e) > .0003) { v[n] += e * k; dirty = true; } else v[n] = g[n]; }
      const want = !calm && !rec && !ptr.size && g.lift === 1 && g.z < 1.35 && viewName !== "Front" ? 1 : 0; bobK += (want - bobK) * Math.min(1, dt / 600);
    }
    open = book.tick(clock, dt); if (rec) sample(dt);
  }
  function paint(t) {
    roomy = filming && S.mark !== "none" && cam.aspect > .7 ? 1 : 0; size = filming ? S.zoom / 100 * (roomy ? .9 : 1) : 1; place(bobK); studio.update(t);
    renderer.clear(); renderer.render(scene, cam); if (filming && (S.mark !== "none" || S.line.trim())) { renderer.clearDepth(); renderer.render(hud, flatCam); }
    if (filming && clip && playing && S.card && ct > clip.d) { renderer.clearDepth(); renderer.render(card.draw(ct - clip.d), flatCam); }
  }

  /* ---------- live loop ---------- */
  let last = 0, slow = 0, dpr = Math.min(devicePixelRatio || 1, 2), shown = -1;
  function frame(now) {
    requestAnimationFrame(frame); if (busy) { last = now; return; }
    const dt = clamp(now - last, 1, 60); slow = slow * .96 + (now - last) * .04; last = now;
    if (slow > 34 && dpr > 1 && now > 4000) { dpr = 1; slow = 0; layout(); }
    if (clip && playing && ct >= clip.d + extra()) rewind();
    advance(dt); if (book.at !== shown) label();
    if (calm && !dirty && !book.moving && !playing) return; dirty = false; paint(calm ? 0 : now / 1000);
  }
  function layout() {
    const sw = stage.clientWidth, sh = stage.clientHeight; let x = 0, y = 0, w = sw, h = sh; if (!sw || busy) return;
    if (filming) { const [pw, ph] = pixels(S), small = sw < 700, t = small ? 64 : 72, b = small ? 66 : 82, aw = sw - 32, ah = Math.max(80, sh - t - b), k = Math.min(aw / pw, ah / ph); w = Math.round(pw * k); h = Math.round(ph * k); x = Math.round((sw - w) / 2); y = Math.round(t + (ah - h) / 2); }
    Object.assign(view.style, {left: x + "px", top: y + "px", width: w + "px", height: h + "px"}); Object.assign($("guide").style, {left: x + "px", top: y + "px", width: w + "px", height: h + "px"});
    resize(Math.round(w * dpr), Math.round(h * dpr)); $("guide").hidden = !filming; const pr = pixels(S), tall = pr[1] / pr[0] > 1.6; [...$("guide").children].forEach(q => { q.hidden = !(S.safe && tall); }); $("safewrap").hidden = !tall;
  }
  function resize(w, h) { renderer.setSize(w, h, false); cam.aspect = w / h; studio.fit(w / h); cam.updateProjectionMatrix(); drawHud(); dirty = true; }
  const watch = new ResizeObserver(layout); watch.observe(stage);

  /* ---------- recording what the person does ---------- */
  function sample(dt) { rec.t += dt / 1000; rec.samples.push({t: rec.t, ...v}); $("live").textContent = `Stop ${rec.t.toFixed(1)} s`; if (rec.t >= 60) endTake(); }
  function beginTake() {
    if (playing) { pause(); Object.assign(v, HOME); Object.assign(g, HOME); } closeOut(); book.speed(1000, 125); book.jump(homeLeaf); rec = {t: 0, start: homeLeaf, turns: [], samples: [{t: 0, ...v}]};
    stage.classList.add("rec"); $("live").hidden = false; $("info").textContent = "Recording. Drag, zoom and turn pages, then press Stop."; $("make").disabled = $("play").disabled = $("still").disabled = true;
  }
  function endTake() {
    if (!rec) return; const m = takeFrom(rec); rec = null; stage.classList.remove("rec"); $("live").hidden = true; $("make").disabled = $("play").disabled = $("still").disabled = false;
    homeLeaf = m.from(); moves["My take"] = m; choose("My take");
  }

  /* ---------- controls: book ---------- */
  function turn(n) { n = clamp(n, 0, LEAVES); if (busy) return; if (playing) pause(); homeLeaf = n; if (!rec) book.speed(1000, 125); else rec.turns.push([rec.t, n]); book.go(n); }
  function label() {
    const n = shown = book.at, q = $("where").children; let c = 0; CHAPTERS.forEach(([, k], i) => { if (n >= k) c = i; });
    q[0].textContent = n === 0 ? "Front cover" : n === LEAVES ? "Back cover" : NAMES[2 * n - 1]; q[1].textContent = n === 0 || n === LEAVES ? "A4 landscape" : n === 1 ? "Page 1 of 60" : n === 31 ? "Page 60 of 60" : `Pages ${2 * n - 2} and ${2 * n - 1} of 60`; if (n === 31) q[0].textContent = "Colophon";
    $("pos").value = n; fill($("pos")); $("pos").setAttribute("aria-valuetext", q[0].textContent); $("prev").disabled = n === 0; $("next").disabled = n === LEAVES;
    [...$("list").children].forEach((b, i) => b.setAttribute("aria-current", i === c));
  }
  const fill = e => e.style.setProperty("--p", (e.value - e.min) / (e.max - e.min) * 100 + "%");
  function setView(n) {
    if (playing) pause(); viewName = n; const t = Math.PI * 2; Object.assign(g, VIEWS[n]); v.yaw = ((v.yaw - g.yaw + Math.PI) % t + t) % t - Math.PI + g.yaw;
    if (n === "Full cover" && (book.at < 6 || book.at > 26)) turn(16); if (n === "Spine") turn(0); press("views", n); dirty = true;
  }
  const press = (id, n) => [...$(id).querySelectorAll("button[data-k]")].forEach(b => b.setAttribute("aria-pressed", b.dataset.k === String(n)));
  const delegate = (id, fn) => { $(id).onclick = e => { const b = e.target.closest("button[data-k]"); if (b) fn(b.dataset.k); }; };
  function useSet(n) { S.set = n; document.documentElement.style.setProperty("--plain", S.plain); studio.use(n, S.plain); stage.dataset.tone = filming ? "dark" : studio.tone; press("sets", n); drawHud(); keep(); }

  $("sets").innerHTML = Object.entries(SETS).map(([n, s]) => `<button data-k="${n}"><i style="background:${s.chip}"></i>${n}</button>`).join("");
  $("views").innerHTML = Object.keys(VIEWS).map(n => `<button data-k="${n}">${n}</button>`).join("");
  delegate("sets", n => { if (busy) return; useSet(n); if (n === "Plain") { $("ink").value = S.plain; try { $("ink").showPicker(); } catch { $("ink").click(); } } }); $("ink").oninput = e => { S.plain = e.target.value; useSet("Plain"); };
  delegate("views", n => { if (!busy) setView(n); });
  $("list").innerHTML = CHAPTERS.map(([t, n, p]) => { const k = FACES.indexOf(p); return `<button data-k="${n}"><i style="background-position:${k % 8 / 7 * 100}% ${(k >> 3) / 7 * 100}%"></i>${t}</button>`; }).join("");
  $("track").insertAdjacentHTML("beforeend", CHAPTERS.map(([, n]) => `<i style="left:calc(6px + (100% - 12px)*${n / LEAVES})"></i>`).join(""));
  const toc = on => { $("list").hidden = !on; $("toc").setAttribute("aria-expanded", on); };
  $("toc").onclick = () => toc($("list").hidden); delegate("list", n => { toc(false); if (viewName === "Full cover" || viewName === "Spine") setView("Float"); turn(+n); });
  $("prev").onclick = () => turn(book.at - 1); $("next").onclick = () => turn(book.at + 1); $("pos").oninput = e => { fill(e.target); turn(+e.target.value); };
  $("full").onclick = () => { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); p?.catch?.(() => {}); if (!p) $("full").hidden = true; }; if (!document.fullscreenEnabled) $("full").hidden = true;
  addEventListener("keydown", e => {
    if (/INPUT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key;
    if (k === "ArrowRight" || k === "PageDown") turn(book.at + 1); else if (k === "ArrowLeft" || k === "PageUp") turn(book.at - 1); else if (k === "Home") turn(0); else if (k === "End") turn(LEAVES);
    else if (k === "Escape" && !$("list").hidden) toc(false); else if (k === " " && filming && e.target === stage && !rec) $("play").click(); else return; e.preventDefault();
  });

  const ptr = new Map(); let moved = 0, pinch = 0;
  const unit = () => 2 * Math.tan(cam.fov * Math.PI / 360) * dist / view.clientHeight, pan = (dx, dy) => { g.x = clamp(g.x - dx * unit(), -W, W); g.y = clamp(g.y + dy * unit(), -H, H); v.x = g.x; v.y = g.y; };
  const take = () => { if (playing) { pause(); } };
  view.addEventListener("pointerdown", e => { if (busy) return; toc(false); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = ptr.size > 1 ? 99 : 0; pinch = 0; view.setPointerCapture(e.pointerId); });
  view.addEventListener("pointermove", e => {
    const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy); if (moved <= 6) return; take();
    if (ptr.size === 2) { const [q, r] = [...ptr.values()], d = Math.hypot(q[0] - r[0], q[1] - r[1]); if (pinch) g.z = clamp(g.z * d / pinch, .5, 5); pinch = d; pan(dx / 2, dy / 2); return; }
    stage.classList.add("drag"); if (g.z > 1.6 || e.shiftKey || e.buttons === 2) pan(dx, dy);
    else { g.yaw += dx * .0075; if (g.lift < .5) g.ce = clamp(g.ce + dy * .005, .12, 1.4); else g.pitch = clamp(g.pitch + dy * .005 * (Math.cos(g.yaw) < 0 ? -1 : 1), -1.35, .7); if (viewName) { viewName = ""; press("views", ""); } }
  });
  const up = e => {
    if (!ptr.delete(e.pointerId)) return; stage.classList.remove("drag"); if (e.type === "pointercancel" || moved > 6) return;
    if (book.at === 0) return turn(1); if (book.at === LEAVES) return turn(LEAVES - 1);
    const r = view.getBoundingClientRect(), s = book.book.localToWorld(new THREE.Vector3()).project(cam).x, x = (e.clientX - r.left) / r.width * 2 - 1; turn(book.at + ((x > s) === (Math.cos(v.yaw) > 0) ? 1 : -1));
  };
  view.addEventListener("pointerup", up); view.addEventListener("pointercancel", up); view.addEventListener("contextmenu", e => e.preventDefault());
  view.addEventListener("wheel", e => { e.preventDefault(); if (busy) return; take(); g.z = clamp(g.z * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0014)), .5, 5); if (g.z <= 1.02) g.x = g.y = 0; }, {passive: false});

  /* ---------- controls: video ---------- */
  let done = null, stop = false; const seg = (id, key, list) => { $(id).innerHTML = list.map(([k, t]) => `<button data-k="${k}">${t}</button>`).join(""); delegate(id, k => { S[key] = typeof S[key] === "number" ? +k : k; sync(); layout(); }); };
  seg("size", "size", [[720, "720"], [1080, "1080"], [1440, "1440"]]); seg("fps", "fps", [[24, "24"], [30, "30"], [60, "60"]]); seg("quality", "quality", [[0, "Light"], [1, "Good"], [2, "Best"]]); seg("kind", "kind", [["mp4", "MP4"], ["webm", "WebM"]]);
  seg("mark", "mark", [["none", "None"], ["ultra", "Ultra"], ["pixelup", "Pixelup"], ["both", "Both"]]);
  $("formats").innerHTML = Object.entries(FORMATS).map(([n, [w, h]]) => { const k = 32 / Math.max(w, h, 1); return `<button data-k="${n}"><i style="width:${w ? w * k : 26}px;height:${h ? h * k : 26}px;${w ? "" : "border-style:dashed"}"></i>${n}</button>`; }).join("");
  delegate("formats", k => { S.format = k; closeOut(); sync(); layout(); }); for (const k of ["w", "h"]) $(k).oninput = e => { S[k] = +e.target.value || S[k]; sync(1); layout(); };
  function drawMoves() { $("moves").innerHTML = Object.entries(moves).map(([n, m]) => `<button data-k="${n}">${n}<small>${m.note}</small></button>`).join("") + `<button id="rec"><span>${moves["My take"] ? "Record again" : "Record your own"}<small>Move the book yourself</small></span></button>`; $("rec").onclick = beginTake; }
  $("moves").addEventListener("click", e => { const b = e.target.closest("button[data-k]"); if (b && !busy && !rec) choose(b.dataset.k); });
  function choose(n) { S.move = n; S.secs = moves[n].secs; closeOut(); drawMoves(); sync(); play(); }
  function play() { loadClip(); rewind(); playing = true; $("play").textContent = "Pause preview"; press("views", ""); viewName = ""; }
  function pause() { if (!playing) return; playing = false; homeLeaf = book.at; const t = Math.PI * 2; v.yaw = (v.yaw % t + t) % t; if (v.yaw > Math.PI) v.yaw -= t; Object.assign(g, v); $("play").textContent = "Play preview"; }
  function sync(typing) {
    press("moves", S.move); press("formats", S.format); for (const k of ["size", "fps", "quality", "kind"]) press(k, S[k]); $("wh").hidden = S.format !== "Custom"; $("size").parentNode.style.opacity = S.format === "Custom" ? .35 : 1;
    if (!typing) { $("w").value = S.w; $("h").value = S.h; $("line").value = S.line; $("card").checked = S.card; press("mark", S.mark); $("safe").checked = S.safe; }
    $("secs").value = S.secs; $("zoom").value = S.zoom; fill($("secs")); fill($("zoom")); $("secsv").textContent = `${S.secs} s`; $("zoomv").textContent = `${S.zoom}%`;
    const [w, h] = pixels(S); $("fnote").textContent = `${FORMATS[S.format][2]}, ${w} × ${h} px`; if (!busy && !rec && !done) $("info").textContent = `${w} × ${h}, ${+(S.secs + extra()).toFixed(1)} s at ${S.fps} frames, ${S.kind === "mp4" ? "MP4" : "WebM"}`; keep();
  }
  $("secs").oninput = e => { S.secs = +e.target.value; closeOut(); sync(); if (playing) play(); }; $("zoom").oninput = e => { S.zoom = +e.target.value; sync(); dirty = true; };
  $("line").oninput = e => { S.line = e.target.value; drawHud(); keep(); }; $("card").onchange = e => { S.card = e.target.checked; closeOut(); drawHud(); sync(); }; $("safe").onchange = e => { S.safe = e.target.checked; layout(); keep(); };
  $("play").onclick = () => playing ? pause() : play();
  function filmMode(on) {
    if (busy) return; if (rec) endTake(); filming = on; $("panel").hidden = !on; document.body.classList.toggle("filming", on); $("film").hidden = on; $("film").setAttribute("aria-expanded", on); stage.dataset.tone = on ? "dark" : studio.tone; toc(false);
    if (on) { homeLeaf = book.at; drawMoves(); sync(); layout(); calm ? (loadClip()) : play(); } else { pause(); closeOut(); book.speed(1000, 125); setView("Float"); layout(); }
  }
  $("film").onclick = () => filmMode(true); $("shut").onclick = () => filmMode(false); $("live").onclick = endTake;

  let downloads = null, asked = window.claude?.use ? window.claude.use("downloads").then(d => { downloads = d; }).catch(() => {}) : null;
  function closeOut() { if (done) URL.revokeObjectURL(done.url); done = null; $("out").hidden = true; $("out").textContent = ""; $("make").textContent = "Create video"; $("pair").hidden = false; }
  function finish(blob, ext, w, h) {
    done = {blob, url: URL.createObjectURL(blob), name: `Ultra.sh book ${S.move} ${w}x${h}.${ext}`}; const m = document.createElement(ext === "png" ? "img" : "video"); m.src = done.url; if (ext !== "png") Object.assign(m, {loop: true, muted: true, playsInline: true, controls: true, autoplay: !calm}); else m.alt = "Still of the book";
    $("out").replaceChildren(m); $("out").hidden = false; $("info").textContent = `Ready: ${w} × ${h} ${ext.toUpperCase()}, ${(blob.size / 1048576).toFixed(1)} MB`; $("make").textContent = ext === "png" ? "Save image" : "Save video"; $("pair").hidden = true; const b = document.createElement("button"); b.textContent = "Back to editing"; b.style.cssText = "width:100%;margin-bottom:8px;background:var(--k3)"; b.onclick = () => { closeOut(); sync(); }; $("out").append(b);
  }
  async function save() {
    if (!downloads && asked) { $("info").textContent = "Getting ready to save"; await Promise.race([asked, new Promise(r => setTimeout(r, 8000))]); }
    if (!window.claude?.use) { const a = document.createElement("a"); a.href = done.url; a.download = done.name; a.click(); return; }
    if (!downloads) { $("info").textContent = "Saving is not available here. Open this page signed in to claude.ai, or right-click the video above."; return; }
    try { await downloads.save({filename: done.name, data: done.blob}); $("info").textContent = "Saved to your device."; }
    catch (e) { $("info").textContent = {declined: "Not saved. Press the button to try again.", rate_limited: "A save is already open. Try again in a moment.", too_large: "That file is too large here. Try a lower resolution.", host_unavailable: "This app can't save files. Open the page in a browser."}[e?.code] || "Couldn't save. Open the page in a browser and try again."; }
  }
  const lock = on => { busy = on; $("opts").inert = on; document.querySelector(".strip").inert = on; $("dock").inert = on; $("pair").hidden = on; $("shut").disabled = on; $("bar").hidden = !on; $("bar").firstChild.style.width = 0; };
  async function render(still) {
    const [w, h] = pixels(S), fps = S.fps, frames = Math.round((S.secs + extra()) * fps), kept = still ? null : clock, began = performance.now(), was = playing; stop = false; lock(true); $("make").textContent = "Cancel";
    studio.sharp(true); book.strict(true); resize(w, h); let error = "";
    try {
      if (still) { await book.ready(); paint(clock / 1000); finish(await new Promise(r => view.toBlob(r, "image/png")), "png", w, h); }
      else {
        loadClip(); rewind(); playing = true; clock = 0;
        const o = await encode({canvas: view, w, h, fps, frames, kind: S.kind, quality: S.quality, stopped: () => stop,
          draw: async i => { advance(i ? 1000 / fps : .001); await book.ready(); paint(i / fps); },
          progress: p => { $("bar").firstChild.style.width = p * 100 + "%"; const s = (performance.now() - began) / p * (1 - p) / 1000; $("info").textContent = `Creating ${Math.round(p * 100)}%${p > .06 ? `, ${s < 60 ? Math.ceil(s) + " s" : Math.ceil(s / 60) + " min"} left` : ""}`; }});
        if (o) finish(o.blob, o.kind, w, h);
      }
    } catch (e) { console.error(e); error = "This device couldn't make that size. Try 720, or fewer frames a second."; }
    if (kept !== null) clock = kept; studio.sharp(false); book.strict(false); lock(false); layout(); if (!still || was) { loadClip(); rewind(); playing = true; $("play").textContent = "Pause preview"; }
    if (!done) { $("make").textContent = "Create video"; sync(); if (error) $("info").textContent = error; } else $("pair").hidden = true;
  }
  $("make").onclick = () => { if (busy) stop = true; else if (done) save(); else if (!canEncode()) $("info").textContent = "This browser can't make videos. Use a current Chrome, Edge or Safari."; else render(false); };
  $("still").onclick = () => render(true);

  /* ---------- go ---------- */
  useSet(S.set); setView("Float"); label(); book.jump(0); layout();
  book.load(p => { $("load").style.width = p * 100 + "%"; dirty = true; }).then(() => { $("load").style.opacity = 0; });
  requestAnimationFrame(frame);
  window.studio = {turn, setView, useSet, filmMode, choose, S, sync, layout, render, get done() { return done; }};
}
