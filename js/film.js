/* Movement, formats and the frame-by-frame video encoder. */
import {Muxer as Mp4, ArrayBufferTarget as Mp4Target} from "./mp4-muxer.js";
import {Muxer as Webm, ArrayBufferTarget as WebmTarget} from "./webm-muxer.js";

export const HOME = {yaw: -.34, pitch: -.26, ce: .1, lift: 1, z: 1, x: 0, y: 0};
export const VIEWS = {
  Float: HOME,
  Front: {yaw: 0, pitch: 0, ce: 0, lift: 1, z: .97, x: 0, y: 0},
  Table: {yaw: -.12, pitch: -Math.PI / 2, ce: .82, lift: 0, z: 1, x: 0, y: 0},
  Spine: {yaw: 1.02, pitch: -.1, ce: .1, lift: 1, z: .98, x: 0, y: 0},
  "Full cover": {yaw: Math.PI, pitch: 0, ce: .02, lift: 1, z: .95, x: 0, y: 0}
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const io = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, out = t => 1 - (1 - t) ** 3, seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1);
const blend = (p, q, t) => Object.fromEntries(Object.keys(HOME).map(k => [k, mix(p[k], q[k], t)]));
const P = o => ({...HOME, ...o});

/* Each move: seconds it likes, the leaf it starts on, page turns as [when 0-1, leaf], and a pose for every moment. */
export const MOVES = {
  Reveal: {note: "Cover spins in, then opens", secs: 8, from: () => 0, turns: [[.44, 5]],
    pose: u => { const s = out(seg(u, 0, .45)); return blend(P({yaw: -3.5, pitch: -.05, z: .62, ce: .24}), P({yaw: mix(.32, -.22, io(seg(u, .4, 1))), pitch: -.2, z: mix(1.02, .95, u)}), s); }},
  "One U": {note: "The cover opens flat into the U", secs: 7, from: () => 0, turns: [[.2, 16]],
    pose: u => { const s = io(seg(u, .22, .78)); return P({yaw: mix(mix(.5, .12, out(seg(u, 0, .25))), Math.PI, s), pitch: mix(-.16, 0, s), ce: mix(.12, .02, s), z: mix(1, .95, out(seg(u, .5, 1)))}); }},
  "Flip through": {note: "Every chapter, front to back", secs: 14, from: () => 0,
    turns: d => { const all = [4, 5, 7, 10, 15, 19, 23, 25, 29, 32], n = clamp(Math.round(d / 1.35), 4, 10); return Array.from({length: n}, (_, i) => [.05 + .85 * i / n, all[Math.round(i * 9 / (n - 1))]]); },
    pose: u => P({yaw: .3 * Math.sin(u * Math.PI * 2 + .6), pitch: -.3 + .1 * Math.cos(u * Math.PI * 2), z: mix(.9, .97, u), ce: .12})},
  Turntable: {note: "One full turn, loops cleanly", secs: 8, from: n => n, turns: [], pose: u => P({yaw: -.34 - u * Math.PI * 2, pitch: -.14})},
  "Close up": {note: "Glides across the open pages", secs: 8, from: n => n, turns: [],
    pose: (u, open) => { const s = io(seg(u, .06, .36)), e = io(seg(u, .84, 1)), w = open ? 1.3 : .35; return blend(blend(HOME, P({yaw: mix(.1, -.1, u), pitch: -.1, z: open ? 1.9 : 1.6, x: mix(-w, w, io(seg(u, .3, .82))), y: .06}), s), P({yaw: -.1, z: 1.04}), e); }},
  "Push in": {note: "Slow zoom on the open spread", secs: 6, from: n => n, turns: [], pose: u => { const s = io(u); return P({yaw: mix(-.42, 0, s), pitch: mix(-.34, -.04, s), z: mix(.72, .99, s), ce: mix(.18, .04, s)}); }},
  "Lift off": {note: "Rises from the table and opens", secs: 8, from: () => 0, turns: [[.46, 5]],
    pose: u => { const s = io(seg(u, .1, .55)); return blend(P({...VIEWS.Table, yaw: -.5, z: 1.05}), P({yaw: mix(.3, -.14, u), pitch: -.18, z: .96}), s); }},
  Drift: {note: "Slow float, loops cleanly", secs: 6, from: n => n, turns: [], pose: u => { const a = u * Math.PI * 2; return P({yaw: -.12 + .24 * Math.sin(a), pitch: -.22 + .07 * Math.cos(a), z: .93 + .03 * Math.sin(a), ce: .1 + .04 * Math.cos(a)}); }}
};

export const FORMATS = {"9:16": [9, 16, "Reels, Stories, TikTok"], "4:5": [4, 5, "Instagram feed"], "1:1": [1, 1, "Square post"], "16:9": [16, 9, "X, LinkedIn, YouTube"], Custom: [0, 0, "Your own size"]};
const even = n => Math.max(64, Math.round(n / 2) * 2);
export function pixels(s) {
  if (s.format === "Custom") return [even(clamp(+s.w || 1080, 240, 3840)), even(clamp(+s.h || 1080, 240, 3840))];
  const [w, h] = FORMATS[s.format], k = +s.size / Math.min(w, h); return [even(w * k), even(h * k)];
}

/* A live take, stored as poses and page turns, so it can be saved later in any format. */
export function takeFrom(rec) {
  const s = rec.samples, d = Math.max(.5, rec.t);
  return {note: `Your movement, ${d.toFixed(1)} s`, secs: Math.max(1, Math.round(d * 2) / 2), real: d, from: () => rec.start, turns: rec.turns.map(([t, n]) => [t / d, n]),
    pose: u => { const t = u * d; let lo = 0, hi = s.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; s[m].t <= t ? lo = m : hi = m; } const a = s[lo], b = s[hi]; return b.t > a.t ? blend(a, b, clamp((t - a.t) / (b.t - a.t), 0, 1)) : blend(a, a, 0); }};
}

async function pick(kind, w, h, fps, bitrate) {
  const list = kind === "mp4" ? ["avc1.640028", "avc1.64002a", "avc1.640032", "avc1.640033", "avc1.640034", "avc1.4d0028", "avc1.42e028", "avc1.42001f"] : ["vp09.00.41.08", "vp09.00.51.08", "vp8"];
  for (const codec of list) { const c = {codec, width: w, height: h, framerate: fps, bitrate, bitrateMode: "variable", latencyMode: "quality", ...(kind === "mp4" ? {avc: {format: "avc"}} : {})}; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch {} }
  return null;
}
export const canEncode = () => typeof VideoEncoder !== "undefined" && typeof VideoFrame !== "undefined";

export async function encode({canvas, w, h, fps, frames, kind, quality, draw, progress, stopped}) {
  const bitrate = Math.round(clamp(w * h * fps * [.13, .28, .5][quality], 6e6, 1.2e8));
  let cfg = await pick(kind, w, h, fps, bitrate);
  if (!cfg) { kind = kind === "mp4" ? "webm" : "mp4"; cfg = await pick(kind, w, h, fps, bitrate); }
  if (!cfg) throw new Error("size");
  const target = kind === "mp4" ? new Mp4Target() : new WebmTarget();
  const mux = kind === "mp4" ? new Mp4({target, video: {codec: "avc", width: w, height: h, frameRate: fps}, fastStart: "in-memory"})
    : new Webm({target, video: {codec: cfg.codec === "vp8" ? "V_VP8" : "V_VP9", width: w, height: h, frameRate: fps}});
  let bad = null; const enc = new VideoEncoder({output: (c, m) => mux.addVideoChunk(c, m), error: e => { bad = e; }}); enc.configure(cfg);
  const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  try {
    for (let i = 0; i < frames; i++) {
      if (stopped()) return null;
      await draw(i); const f = new VideoFrame(canvas, {timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps)});
      enc.encode(f, {keyFrame: i % (fps * 2) === 0}); f.close(); progress((i + 1) / frames);
      do await breathe(); while (enc.encodeQueueSize > 4 && !bad); if (bad) throw bad;
    }
    await enc.flush(); mux.finalize();
  } finally { if (enc.state !== "closed") enc.close(); }
  return {blob: new Blob([target.buffer], {type: "video/" + kind}), kind};
}
