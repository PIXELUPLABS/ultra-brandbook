/* The studio sets the book can sit in. World units: 1 = 100 mm, floor at y = 0. */
import * as THREE from "./three.module.min.js";
import {Reflector} from "./reflector.js";

// Ultra's mark, traced in its own 124-unit box
const MARK = [[0,0],[21.045,0],[41.055,20.18],[41.055,82.97],[61.93,82.97],[61.93,0],[83.14,0],[124.03,41.05],[124.03,124.2],[102.98,124.2],[62.1,83.15],[62.1,124.2],[41.055,124.2],[0,82.97]];
const HULL = [[0,0],[83.14,0],[124.03,41.05],[124.03,124.2],[41.05,124.2],[0,82.97]];
// Pixelup Labs symbol: two facets, in its own 29 by 25 box
const PXL = [[[11.766,9.263],[16.23,16.997],[27.585,16.997],[21.91,26.837],[30.837,26.833],[36.514,16.997],[32.049,9.263]],[[7.305,16.996],[16.234,16.996],[21.914,26.835],[17.447,34.566]]];
const LIME = "#D0EF0E";
const pts = (list, h) => list.map(([x, y]) => new THREE.Vector2((x - 62) / 124.2 * h, (62.1 - y) / 124.2 * h));
function inset(p, d) {                       // shrink a convex outline by d on every edge
  const n = p.length, e = p.map((a, i) => { const b = p[(i + 1) % n], v = b.clone().sub(a).normalize(), k = new THREE.Vector2(v.y, -v.x); if (k.dot(a) > 0) k.negate(); return [a.clone().addScaledVector(k, d), v]; });
  return e.map(([b, v], i) => { const [a, u] = e[(i + n - 1) % n], t = ((b.x - a.x) * v.y - (b.y - a.y) * v.x) / (u.x * v.y - u.y * v.x); return a.clone().addScaledVector(u, t); });
}

export const SETS = {
  Gallery: {tone: "light", chip: "linear-gradient(135deg,#8f918a 34%,#d6d8cf 34% 60%,#8f918a 60%)", top: "#85877f", low: "#b9bbb2", glow: "#eceee6", power: .85, floor: "#94968e", mirror: .3, shade: .4, thing: "gallery"},
  Pixelup: {tone: "dark", chip: "linear-gradient(#000 12%,#2436FF 58%,#E9EBFF)", top: "#000004", low: "#2436FF", glow: "#4f5eff", power: .75, rise: .34, floor: "#1c2bd6", mirror: .5, shade: .42, thing: "pixelup"},
  Night:   {tone: "dark", chip: "radial-gradient(circle at 50% 50%,#d9dbd2 0 20%,#4c4e49 48%,#060606 76%)", top: "#040404", low: "#0b0b0a", glow: "#b4b7ab", power: .95, floor: "#060606", mirror: .7, shade: .55, thing: "gates"},
  Racks:   {tone: "dark", chip: "linear-gradient(90deg,#3a3b38 0 28%,#111 28% 36%,#575852 36% 62%,#111 62% 70%,#D0EF0E 70%)", top: "#4e504a", low: "#7d8077", glow: "#c3c6bb", power: .7, floor: "#565851", mirror: .34, shade: .5, thing: "racks"},
  Lime:    {tone: "light", chip: "#D0EF0E", top: "#C6E40B", low: "#D0EF0E", glow: "#E3FA5C", power: .5, floor: "#CDEB0D", mirror: .1, shade: .26, thing: "relief", colour: "#C2DF0A"},
  Cream:   {tone: "light", chip: "#ECEDE1", top: "#B9BAAD", low: "#CFD0C3", glow: "#F0F1E6", power: .7, floor: "#C6C7BA", mirror: .12, shade: .24, thing: "relief", colour: "#C2C3B6"},
  Plain:   {tone: "dark", chip: "var(--plain)", floor: "#676767", mirror: .06, shade: .3, thing: null}
};

export function createStudio(renderer, scene) {
  const col = c => new THREE.Color(c), U = {top: {value: col("#000")}, low: {value: col("#000")}, glow: {value: col("#000")}, power: {value: 0}, rise: {value: .55}};
  /* backdrop: a soft sweep with one pool of light behind the book */
  const SKY = "vec3 sky(vec3 v){vec3 c=mix(low,top,smoothstep(0.,rise,v.y));vec2 g=vec2(v.x*1.05,v.y-.1);return mix(c,glow,power*exp(-dot(g,g)*7.)*smoothstep(.15,-.25,v.z));}";
  const dome = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 32), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 d;uniform vec3 top,low,glow;uniform float power,rise;${SKY}
      float n(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec3 c=sky(normalize(d));gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(n(gl_FragCoord.xy)-.5)/170.;}`}));
  dome.renderOrder = -10; scene.add(dome);

  const F = {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}, base: {value: col("#000")}, top: U.top, low: U.low, glow: U.glow, power: U.power, rise: U.rise, mirror: {value: .5}};
  const floor = new Reflector(new THREE.PlaneGeometry(180, 180), {textureWidth: 768, textureHeight: 768, multisample: 4, clipBias: .002, shader: {name: "floor", uniforms: F,
    vertexShader: "uniform mat4 textureMatrix;varying vec4 q;varying vec3 w;void main(){q=textureMatrix*vec4(position,1.);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
    fragmentShader: `uniform vec3 color,base,top,low,glow;uniform float mirror,power,rise;${SKY}uniform sampler2D tDiffuse;varying vec4 q;varying vec3 w;
      float n(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 s=q.xy/q.w;vec3 r=vec3(0.);float a=n(gl_FragCoord.xy)*6.283;
      for(int i=0;i<26;i++){float f=sqrt((float(i)+.5)/26.);a+=2.39996;r+=texture2D(tDiffuse,clamp(s+vec2(cos(a),sin(a)*1.6)*f*.0085,.001,.999)).rgb;}
      r/=26.;vec3 e=normalize(cameraPosition-w);float k=mirror*(.45+.55*pow(1.-max(e.y,0.),2.));
      vec3 c=mix(base,r,k);c=mix(c,sky(normalize(vec3(w.x,0.,w.z))),smoothstep(6.,40.,length(w.xz)));gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(n(gl_FragCoord.xy+7.)-.5)/170.;}`}});
  Object.assign(floor.material.uniforms, U); const fu = floor.material.uniforms;
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const flat = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.rotation.x = -Math.PI / 2; o.position.y = y; scene.add(o); return o; };
  const shade = flat(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({opacity: .4}), .006); shade.receiveShadow = true;

  /* ---------- things that stand in the sets ---------- */
  const things = {}, group = n => { const g = things[n] = new THREE.Group(); g.visible = false; scene.add(g); return g; };
  const glowMap = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); [[0, 1], [.25, .55], [.5, .2], [.75, .05], [1, 0]].forEach(([s, a]) => g.addColorStop(s, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  const halo = (g, w, h, y, z, c, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: glowMap, color: c, transparent: true, opacity: o, depthWrite: false, fog: false})); m.position.set(0, y, z); g.add(m); return m; };
  const solid = (h, d, bev) => new THREE.ExtrudeGeometry(new THREE.Shape(pts(MARK, h)), {depth: d, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 1});

  /* Gallery: three walls, each cut with the outline of the mark, stepping back into the light */
  { const g = group("gallery"), sheet = (h, w, t) => { const s = new THREE.Shape([[-w, -.2], [w, -.2], [w, t], [-w, t]].map(([x, y]) => new THREE.Vector2(x, y))); s.holes.push(new THREE.Path(pts(HULL, h).map(p => new THREE.Vector2(p.x, p.y + h / 2 + .02)).reverse())); return s; };
    const wall = (z, h, face, cut) => { const s = sheet(h, 40, 34), seal = new THREE.Mesh(new THREE.ShapeGeometry(sheet(h + .04, 31, 21)), new THREE.MeshStandardMaterial({color: face, roughness: .95, fog: false})); seal.position.z = z + .86; g.add(seal);   // second skin with other seams, so no pinholes
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, {depth: .9, bevelEnabled: false}), [new THREE.MeshStandardMaterial({color: face, roughness: .95, fog: false}), new THREE.MeshBasicMaterial({color: cut, fog: false})]); m.position.z = z; g.add(m); };
    wall(-5.6, 7.4, "#858780", "#d7d9d0"); wall(-8.4, 6.5, "#a3a59d", "#e6e8df"); wall(-11.4, 5.7, "#c2c4bb", "#f3f5ec"); halo(g, 16, 14, 3.2, -13, "#fbfcf6", .9); }

  /* Pixelup: their symbol as a quiet relief in the same blue, under two slanting shafts of light */
  { const g = group("pixelup"), k = 9.6 / 25.3; halo(g, 22, 18, 4.4, -11.6, "#6b78ff", .75);
    for (const f of PXL) { const geo = new THREE.ExtrudeGeometry(new THREE.Shape(f.map(([x, y]) => new THREE.Vector2((x - 21.9) * k, (21.9 - y) * k))), {depth: .9, bevelEnabled: true, bevelThickness: .06, bevelSize: .035, bevelSegments: 1});
      const m = new THREE.Mesh(geo, [new THREE.MeshBasicMaterial({color: "#1a2ae6", fog: false}), new THREE.MeshBasicMaterial({color: "#aab2ff", fog: false})]); m.position.set(0, 4.6, -10.5); g.add(m); }
    for (const [x, w, o] of [[-3.4, 2.6, .2], [3.8, 4.6, .13]]) { const q = new THREE.PlaneGeometry(1, 1), P = q.attributes.position; [[-w / 2 + 5.2, 13], [w / 2 + 5.2, 13], [-w / 2 - 3.4, -1], [w / 2 - 3.4, -1]].forEach(([X, Y], i) => P.setXYZ(i, X, Y, 0));
      const c = document.createElement("canvas"); c.width = 4; c.height = 128; const t = c.getContext("2d"), n = t.createLinearGradient(0, 0, 0, 128); n.addColorStop(0, "rgba(255,255,255,1)"); n.addColorStop(1, "rgba(255,255,255,0)"); t.fillStyle = n; t.fillRect(0, 0, 4, 128);
      const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(c), transparent: true, opacity: o, depthWrite: false, fog: false})); m.position.set(x, 0, -8.6); g.add(m); } }

  const rings = []; { const g = group("gates"), o = pts(HULL, 8.6), s = new THREE.Shape(o); s.holes.push(new THREE.Path(inset(o, .07))); const geo = new THREE.ShapeGeometry(s);
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color: LIME, side: THREE.DoubleSide, fog: false})); m.position.set(0, 4.3, -3.4 - i * 2.6); g.add(m); rings.push(m); } halo(g, 24, 20, 3.6, -27.5, "#dfe2d6", .95); }

  let cols, leds; const CX = 23, CZ = 13; { const g = group("racks");
    cols = new THREE.InstancedMesh(new THREE.BoxGeometry(1.25, 1, 1.25).translate(0, .5, 0), new THREE.MeshStandardMaterial({color: "#7c7e76", roughness: .6}), CX * CZ);
    leds = new THREE.InstancedMesh(new THREE.BoxGeometry(.86, .05, .02), new THREE.MeshBasicMaterial({color: "#fff"}), CX * CZ); cols.frustumCulled = leds.frustumCulled = false; g.add(cols, leds); }
  const lift = new THREE.Matrix4(), tint = new THREE.Color(), lime = col(LIME), off = col("#43453f");
  function racks(t) {
    for (let j = 0, k = 0; j < CZ; j++) for (let i = 0; i < CX; i++, k++) {
      const x = (i - 11) * 1.42, z = -4.6 - j * 1.42, h = .5 + j * .36 + Math.abs(i - 11) * .13 + .5 * (1 + Math.sin(i * .62 + t * .9) * Math.cos(j * .7 - t * .6)), q = Math.sin(i * 12.9 + j * 78.2) * 43758.5, r = q - Math.floor(q);
      cols.setMatrixAt(k, lift.makeScale(1, h, 1).setPosition(x, 0, z)); leds.setMatrixAt(k, lift.makeTranslation(x, h - .16, z + .635));
      leds.setColorAt(k, tint.copy(off).lerp(lime, r > .62 ? .35 + .65 * Math.max(0, Math.sin(t * (1 + r * 2) + r * 40)) : 0));
    }
    cols.instanceMatrix.needsUpdate = leds.instanceMatrix.needsUpdate = leds.instanceColor.needsUpdate = true;
  }
  const relief = new THREE.MeshStandardMaterial({roughness: .9, envMapIntensity: .15}); { const g = group("relief"), m = new THREE.Mesh(solid(9.4, 1.4, .1), relief); m.position.set(0, 4.8, -9.5); g.add(m); }

  /* soft boxes, seen only as reflections on the laminated cover */
  { const s = new THREE.Scene(), box = (w, h, p, v) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(v, v, v), side: THREE.DoubleSide})); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
    s.background = col("#0c0c0c"); box(7, 1.2, [0, 6, 2], 7); box(1, 7, [-6, 1, 1.5], 5); box(.8, 6, [6, 1, -1], 4);
    const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(s, .03).texture; scene.environmentIntensity = .1; p.dispose(); }

  let now = "", spec = SETS.Gallery;
  return {
    get tone() { return spec.tone; }, get name() { return now; },
    use(name, plain) {
      now = name; spec = SETS[name];
      if (name === "Plain") { const c = col(plain), l = c.r * .21 + c.g * .72 + c.b * .07; spec.top = spec.low = spec.glow = spec.floor = plain; spec.power = 0; spec.tone = l > .2 ? "light" : "dark"; }
      U.top.value.set(spec.top); U.low.value.set(spec.low); U.glow.value.set(spec.glow); U.power.value = spec.power; U.rise.value = spec.rise || .55;
      fu.base.value.set(spec.floor); fu.mirror.value = spec.mirror; shade.material.opacity = spec.shade;
      if (spec.colour) relief.color.set(spec.colour);
      for (const k in things) things[k].visible = k === spec.thing;
      scene.fog = new THREE.Fog(spec.low, 16, 52);
    },
    update(t) {
      if (spec.thing === "racks") racks(t);
      if (spec.thing === "gates") rings.forEach((m, i) => { const w = .5 + .5 * Math.sin(i * .75 - t * 2.4), f = (.1 + .9 * w * w * w) * Math.max(.25, 1 - i * .035); m.material.color.copy(lime).multiplyScalar(f); });
    },
    fit(aspect) { const k = Math.max(.56, Math.min(1, .56 + .44 * (aspect - .56) / .9)); things.relief.scale.set(k, k, 1); things.pixelup.scale.set(k, k, 1); const w = Math.max(.72, k); things.gallery.scale.set(w, w, 1); },
    sharp(on) { const s = on ? 1280 : 768; floor.getRenderTarget().setSize(s, s); }
  };
}
