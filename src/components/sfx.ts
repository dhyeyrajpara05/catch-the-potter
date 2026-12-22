/** Short game sounds made with Web Audio, so there is nothing to download. Respects the mute switch. */
import { isMuted } from "./Faaah";
let ac: AudioContext | null = null;
const ctx = () => { try { ac ??= new AudioContext(); if (ac.state === "suspended") void ac.resume(); return ac; } catch { return null; } };
function tone(c: AudioContext, type: OscillatorType, f0: number, f1: number, at: number, len: number, vol: number) {
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + 0.03);
}
function noise(c: AudioContext, f0: number, f1: number, at: number, len: number, vol: number) {
  const b = c.createBuffer(1, Math.floor(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at;
  s.buffer = b; q.type = "lowpass"; q.frequency.setValueAtTime(f0, t); q.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(q).connect(g).connect(c.destination); s.start(t);
}
const play = (fn: (c: AudioContext) => void) => () => { if (isMuted()) return; const c = ctx(); if (c) try { fn(c); } catch { /* no audio */ } };
export const sfx = {
  cast: play((c) => { tone(c, "sawtooth", 260, 1500, 0, 0.45, 0.07); tone(c, "sine", 900, 2600, 0.05, 0.5, 0.09); noise(c, 5200, 900, 0, 0.7, 0.08); }),
  hit: play((c) => { noise(c, 2400, 70, 0, 0.75, 0.55); tone(c, "sine", 150, 36, 0, 0.6, 0.6); noise(c, 5000, 700, 0.12, 0.5, 0.12); }),
  block: play((c) => { for (const [f, v] of [[880, 0.18], [1320, 0.12], [2217, 0.07]]) tone(c, "triangle", f, f * 0.97, 0, 0.8, v); noise(c, 7000, 1500, 0, 0.15, 0.12); }),
  build: play((c) => { for (let i = 0; i < 3; i++) { tone(c, "square", 210, 90, i * 0.13, 0.09, 0.12); noise(c, 1800, 300, i * 0.13, 0.08, 0.2); } tone(c, "triangle", 660, 990, 0.42, 0.3, 0.14); }),
  coin: play((c) => { tone(c, "sine", 1318, 1318, 0, 0.18, 0.16); tone(c, "sine", 1975, 1975, 0.08, 0.4, 0.16); }),
  howl: play((c) => { tone(c, "sawtooth", 190, 520, 0, 0.35, 0.1); tone(c, "sawtooth", 520, 150, 0.33, 0.6, 0.1); }),
  snap: play((c) => { for (let i = 0; i < 7; i++) noise(c, 6500, 900, i * 0.055 + (i > 4 ? 0.12 : 0), 0.07, 0.35); noise(c, 1500, 80, 0.42, 0.5, 0.4); tone(c, "square", 420, 70, 0.42, 0.4, 0.08); }),
};
