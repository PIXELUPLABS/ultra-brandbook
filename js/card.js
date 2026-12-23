/* The Pixelup Labs end card, redrawn for every frame.
   0.0 s  a slanted blade in their blue sweeps the book away
   0.5 s  the two halves of the symbol slide along its own 60 degree edge and lock
   0.8 s  the wordmark rises letter by letter
   1.3 s  a hairline runs out and the two small lines settle */
import * as THREE from "./three.module.min.js";

const clamp = x => Math.max(0, Math.min(1, x)), out = x => x >= 1 ? 1 : 1 - 2 ** (-9 * clamp(x)), io = x => { x = clamp(x); return x < .5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2; };
const SLANT = Math.tan(Math.PI / 6), FONT = '"Archivo Expanded", "Helvetica Neue", Arial, sans-serif';

export function createCard() {
  const c = document.createElement("canvas"), x = c.getContext("2d"), back = document.createElement("canvas"), scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({transparent: true, depthTest: false, depthWrite: false})); scene.add(quad);
  let tex = null, sym = [], word = [];
  fetch("pixelup.svg").then(r => r.text()).then(t => { const d = [...t.matchAll(/ d="([^"]+)"/g)].map(m => new Path2D(m[1])); sym = d.slice(0, 2); word = d.slice(2).reverse(); });

  function backdrop(w, h) {
    back.width = w; back.height = h; const b = back.getContext("2d"), m = Math.min(w, h), g = b.createLinearGradient(0, 0, 0, h);
    [[0, "#020206"], [.34, "#03041a"], [.56, "#1220b4"], [.74, "#2436ff"], [.9, "#6d79ff"], [1, "#c9ceff"]].forEach(([k, v]) => g.addColorStop(k, v)); b.fillStyle = g; b.fillRect(0, 0, w, h);
    for (const [a, z, o] of [[.62, .34, .2], [1.06, .16, .12]]) {               // two shafts of light on the symbol's angle
      const s = b.createLinearGradient(0, 0, 0, h * .82); s.addColorStop(0, `rgba(190,198,255,${o})`); s.addColorStop(1, "rgba(190,198,255,0)"); b.fillStyle = s;
      b.beginPath(); b.moveTo(w * a, 0); b.lineTo(w * (a + z), 0); b.lineTo(w * (a + z) - h * SLANT, h); b.lineTo(w * a - h * SLANT, h); b.fill();
    }
    const n = document.createElement("canvas"); n.width = n.height = 256; const q = n.getContext("2d"), px = q.createImageData(256, 256); let seed = 7;   // fine grain keeps the fade from banding
    for (let i = 0; i < px.data.length; i += 4) { seed = seed * 16807 % 2147483647; const v = seed % 256; px.data[i] = px.data[i + 1] = px.data[i + 2] = v; px.data[i + 3] = 9; } q.putImageData(px, 0, 0); b.fillStyle = b.createPattern(n, "repeat"); b.fillRect(0, 0, w, h);
  }
  return {
    size(w, h) {
      if (c.width === w && c.height === h && tex) return; c.width = w; c.height = h; backdrop(w, h); tex?.dispose();
      tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; quad.material.map = tex; quad.material.needsUpdate = true;
    },
    draw(t) {
      const w = c.width, h = c.height, m = Math.min(w, h), run = w + h * SLANT; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
      const blade = e => { x.beginPath(); x.moveTo(-1, 0); x.lineTo(run * e, 0); x.lineTo(run * e - h * SLANT, h); x.lineTo(-1, h); x.closePath(); };
      const e1 = io(t / .62), e2 = io((t - .12) / .66); x.fillStyle = "#2436ff"; blade(e1); x.fill();
      x.save(); blade(e2); x.clip(); x.drawImage(back, 0, 0);

      const lw = w / h > 1.2 ? w * .56 : w * .8, k = lw / 200.4, breathe = 1 + .018 * clamp((t - .5) / 2.9), cx = w / 2, cy = h * .455;
      x.translate(cx, cy); x.scale(breathe, breathe); x.translate(-cx, -cy); const left = cx - lw / 2, top = cy - 25.31 * k / 2, put = () => { x.translate(left - 7.3 * k, top - 9.26 * k); x.scale(k, k); };
      x.fillStyle = "#fff";
      sym.forEach((p, i) => { const e = out((t - .5 - i * .07) / .95), d = (1 - e) * 15 * (i ? -1 : 1); x.save(); put(); x.globalAlpha = clamp((t - .5 - i * .07) / .22); x.translate(d * .5, -d * .866); x.fill(p); x.restore(); });
      x.save(); put(); x.beginPath(); x.rect(42, 13.6, 170, 16.4); x.clip();
      word.forEach((p, i) => { const e = out((t - .78 - i * .034) / .8); x.save(); x.translate(0, (1 - e) * 17.5); x.fill(p); x.restore(); }); x.restore();

      const e = out((t - 1.22) / .9), y = top + 25.31 * k + m * .075, fs = Math.round(m * (w / h > 1.2 ? .027 : .0285)); x.fillStyle = "rgba(255,255,255,.55)"; x.fillRect(left, y, lw * e, Math.max(1, m * .0014));
      x.font = `360 ${fs}px ${FONT}`; x.textBaseline = "alphabetic"; const small = (s, X, al, at) => { const q = out((t - at) / .8); x.globalAlpha = clamp((t - at) / .4); x.textAlign = al; x.fillStyle = "#fff"; x.fillText(s, X, y + fs * 2.05 + (1 - q) * fs * .9); };
      small("Ultra.sh brand book", left, "left", 1.36); small("pixeluplabs.com", left + lw, "right", 1.46); x.restore(); x.globalAlpha = 1;
      tex.needsUpdate = true; return scene;
    }
  };
}
