/** Wing beats, a soft hoot and the rustle of newsprint. Synthesised; respects the mute switch. */
import { isMuted } from "../components/Faaah";
let ac: AudioContext | null = null;
const on = () => { if (isMuted()) return null; try { ac ??= new AudioContext(); if (ac.state === "suspended") void ac.resume(); return ac.state === "running" ? ac : null; } catch { return null; } };
function hush(c: AudioContext, at: number, len: number, f0: number, f1: number, vol: number, q = 0.7) {
  const b = c.createBuffer(1, Math.floor(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at; s.buffer = b; f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + len * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(c.destination); s.start(t);
}
export const flap = () => { const c = on(); if (c) hush(c, 0, 0.2, 520, 190, 0.32); };
export const rustle = () => { const c = on(); if (c) for (let i = 0; i < 9; i++) hush(c, i * 0.055 + Math.random() * 0.03, 0.07, 2600 + Math.random() * 3200, 4800, 0.16, 1.6); };
export const hoot = () => {
  const c = on(); if (!c) return;
  for (const [at, len, v] of [[0, 0.3, 0.12], [0.48, 0.16, 0.08], [0.68, 0.62, 0.14]]) { const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(), t = c.currentTime + at; o.type = "sine"; o.frequency.setValueAtTime(395, t); o.frequency.linearRampToValueAtTime(425, t + len * 0.3); o.frequency.linearRampToValueAtTime(372, t + len); l.frequency.value = 13; lg.gain.value = len > 0.5 ? 9 : 2; l.connect(lg).connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.06); g.gain.setValueAtTime(v, t + len * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(c.destination); o.start(t); l.start(t); o.stop(t + len); l.stop(t + len); }
};
