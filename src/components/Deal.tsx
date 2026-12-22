import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DEAL_EFFECTS } from "../data/sounds";
import { isMuted, useOnBump } from "./Faaah";
import { Coin } from "./icons";

let ctx: AudioContext | null = null;

/** A short synthesised "cha-ching": two bright bell notes and a coin shimmer. */
export function playDeal() {
  if (isMuted()) return;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx ??= new AC();
    const ac = ctx;
    if (ac.state === "suspended") void ac.resume();
    const t0 = ac.currentTime + 0.02;
    const out = ac.createGain();
    out.gain.value = 0.35;
    out.connect(ac.destination);
    const bell = (freq: number, at: number, len: number) => {
      for (const [mult, g] of [[1, 1], [2.76, 0.35], [5.4, 0.12]] as const) {
        const o = ac.createOscillator();
        o.type = "sine";
        o.frequency.value = freq * mult;
        const gain = ac.createGain();
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(g, at + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0008, at + len);
        o.connect(gain).connect(out);
        o.start(at); o.stop(at + len + 0.05);
      }
    };
    bell(1318.5, t0, 0.5);          // E6
    bell(1975.5, t0 + 0.11, 0.9);   // B6
    for (let i = 0; i < 6; i++) bell(2600 + i * 180, t0 + 0.25 + i * 0.045, 0.18);
  } catch { /* audio unavailable */ }
}

/** The animation to show: the admin's choice, or a random one. */
export const pickDealEffect = (want?: string) => (want && DEAL_EFFECTS.some((e) => e.id === want) ? want : DEAL_EFFECTS[Math.floor(Math.random() * DEAL_EFFECTS.length)].id);

/** Burning gold sparks thrown outward from the centre. */
function Sparks({ n, color = "#FFC65A" }: { n: number; color?: string }) {
  return <div className="absolute left-1/2 top-[38%]" aria-hidden="true">{Array.from({ length: n }, (_, i) => { const a = i * 2.399, r = 180 + ((i * 97) % 420); return (
    <motion.span key={i} className="absolute h-[3px] w-[3px] rounded-full" style={{ background: "#fff", boxShadow: `0 0 7px 3px ${color}` }} initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: Math.cos(a) * r, y: [0, Math.sin(a) * r * 0.7, Math.sin(a) * r * 0.7 + 130], opacity: [0, 1, 0.8, 0], scale: [1, 1.4, 0.4] }} transition={{ duration: 1.5 + (i % 5) * 0.22, delay: 0.1 + (i % 7) * 0.02, ease: "easeOut" }} />); })}</div>;
}
const Bloom = ({ c }: { c: string }) => <motion.div className="absolute left-1/2 top-[38%] h-[130vmax] w-[130vmax] -translate-x-1/2 -translate-y-1/2" style={{ background: `radial-gradient(circle, ${c}, transparent 58%)` }} initial={{ scale: 0, opacity: 1 }} animate={{ scale: 1, opacity: [1, 0.85, 0.5] }} transition={{ duration: 1.1, ease: [0.1, 0.8, 0.2, 1] }} aria-hidden="true" />;
/** Silver light pours from the wand. */
const Light = ({ reduce }: { reduce: boolean }) => <><Bloom c="rgb(190 220 255 / .75), rgb(70 120 220 / .28) 32%" />{!reduce && <><motion.div className="absolute left-1/2 top-[38%] h-[160vmax] w-[160vmax] -translate-x-1/2 -translate-y-1/2 opacity-40" style={{ background: "repeating-conic-gradient(rgb(210 232 255 / .55) 0 2deg, transparent 5deg 13deg, rgb(210 232 255 / .3) 15deg, transparent 19deg 31deg)", maskImage: "radial-gradient(circle, #000, transparent 45%)", WebkitMaskImage: "radial-gradient(circle, #000, transparent 45%)" }} animate={{ rotate: 40 }} transition={{ duration: 7, ease: "linear" }} /><Sparks n={34} color="#8fc2ff" /></>}</>;
const Embers = ({ reduce }: { reduce: boolean }) => <><Bloom c="rgb(255 196 92 / .7), rgb(190 90 14 / .28) 32%" />{!reduce && <Sparks n={80} />}</>;
function Rain({ reduce }: { reduce: boolean }) {
  return <><Bloom c="rgb(255 190 80 / .4), transparent 40%" />{!reduce && <div className="absolute inset-0" aria-hidden="true">{Array.from({ length: 54 }, (_, i) => <motion.span key={i} className="absolute" style={{ left: `${(i * 37) % 100}%`, top: -60, filter: i % 3 ? undefined : "blur(3px)" }} animate={{ y: "118vh", rotateY: 1080, rotateZ: i % 2 ? 90 : -70 }} transition={{ duration: 1.4 + (i % 5) * 0.28, delay: (i % 12) * 0.09, ease: "easeIn" }}><Coin size={20 + (i % 4) * 12} /></motion.span>)}</div>}</>;
}
const DEAL_FX: Record<string, (p: { reduce: boolean }) => JSX.Element> = { light: Light, embers: Embers, rain: Rain };

/** Full-screen celebration, shown once per correct flag, for as long as the sound plays. */
export function DealPopup({ trigger, points, title, text, effect = "embers", seconds = 2.6 }: { trigger: number; points: number; title: string; text?: string; effect?: string; seconds?: number }) {
  const [show, setShow] = useState(false);
  const reduce = !!useReducedMotion();
  const started = useRef(0);
  useOnBump(trigger, () => { started.current = performance.now(); setShow(true); });
  useEffect(() => {
    if (!show) return;
    const id = setTimeout(() => setShow(false), Math.max(0, seconds * 1000 - (performance.now() - started.current) - 300));
    return () => clearTimeout(id);
  }, [show, seconds, trigger]);
  const Fx = DEAL_FX[effect] ?? Embers;
  return createPortal(
    <AnimatePresence>
      {show && (
        <motion.div key={trigger} className="pointer-events-none fixed inset-0 z-[80] grid place-items-center overflow-hidden bg-black/80" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} role="status" data-effect={effect}>
          <Fx reduce={reduce} />
          <div className="relative flex flex-col items-center px-4 text-center">
            <motion.p className="gilt font-display text-[clamp(38px,8vw,100px)] font-bold leading-none" initial={{ opacity: 0, letterSpacing: ".3em", filter: "blur(12px)" }} animate={{ opacity: 1, letterSpacing: ".04em", filter: "blur(0px)" }} transition={{ duration: 0.8, delay: 0.15 }}>{text?.trim() || "Mischief managed"}</motion.p>
            <motion.p className="mt-6 inline-flex items-center gap-2.5 font-display text-[34px] font-bold text-[#F6E0AC] [text-shadow:0_2px_4px_#000]" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6 }}><Coin size={32} /> +{points}</motion.p>
            <p className="mt-3 text-[17px] font-bold text-white">{title}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>, document.body);
}
