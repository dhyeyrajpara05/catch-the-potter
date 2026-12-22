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

function Fly({ n, spread }: { n: number; spread: number }) {
  return <>{Array.from({ length: n }, (_, i) => { const a = -Math.PI * (0.12 + 0.76 * (i / (n - 1))); return (
    <motion.span key={i} className="absolute left-1/2 top-1/2 -ml-4 -mt-4" initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: Math.cos(a) * spread * (0.6 + (i % 4) * 0.18), y: [0, Math.sin(a) * spread * (0.8 + (i % 3) * 0.25), 260], opacity: [0, 1, 1, 0], rotate: 400 }} transition={{ duration: 1.5, delay: 0.35 + (i % 6) * 0.03, ease: "easeOut" }}><Coin size={26 + (i % 3) * 9} /></motion.span>); })}</>;
}
function Chest({ reduce }: { reduce: boolean }) {
  return (
    <div className="relative" aria-hidden="true">
      {!reduce && <Fly n={22} spread={330} />}
      <svg viewBox="0 0 220 170" className="relative w-[min(300px,64vw)]"><g stroke="#1a1430" strokeWidth="6" strokeLinejoin="round">
        <ellipse cx="110" cy="84" rx="78" ry="20" fill="#FFE27A" />
        <motion.g initial={{ rotate: 0 }} animate={{ rotate: -24 }} transition={{ delay: 0.25, type: "spring", stiffness: 200, damping: 9 }} style={{ originX: "24px", originY: "82px" }}><path d="M24 82V62c0-28 22-42 86-42s86 14 86 42v20z" fill="#A5602C" /><path d="M62 82V28M158 82V28" stroke="#FFC83D" strokeWidth="12" /></motion.g>
        <path d="M24 86h172v66H24z" fill="#8A4A1E" /><path d="M62 86v66M158 86v66" stroke="#FFC83D" strokeWidth="12" /><rect x="94" y="80" width="32" height="36" rx="6" fill="#FFC83D" /></g><circle cx="110" cy="96" r="5" fill="#1a1430" /></svg>
    </div>
  );
}
function Stars({ reduce }: { reduce: boolean }) {
  return (
    <div className="relative grid h-52 w-72 place-items-center" aria-hidden="true">
      {!reduce && <motion.div className="absolute h-[520px] w-[520px] rounded-full opacity-60" style={{ background: "repeating-conic-gradient(#FFE27A 0 9deg, transparent 9deg 18deg)", maskImage: "radial-gradient(closest-side, #000 20%, transparent)" }} animate={{ rotate: 360 }} transition={{ duration: 14, repeat: Infinity, ease: "linear" }} />}
      {[[0, 0, 150], [-112, 26, 92], [112, 26, 92]].map(([x, y, s], i) => <motion.svg key={i} viewBox="0 0 32 32" width={s} height={s} className="absolute" style={{ x, y }} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: x / 8 }} transition={{ type: "spring", stiffness: 260, damping: 11, delay: 0.15 + (i ? 0.2 + i * 0.12 : 0) }}><path d="m16 2 4.200 9 9.800 1.200-7.200 6.800 1.900 9.700L16 24l-8.700 4.700 1.900-9.700L2 12.200 11.800 11z" fill="#FFC83D" stroke="#1a1430" strokeWidth="1.600" strokeLinejoin="round" /></motion.svg>)}
    </div>
  );
}
function Rain({ reduce }: { reduce: boolean }) {
  return <>{!reduce && <div className="pointer-events-none fixed inset-0" aria-hidden="true">{Array.from({ length: 46 }, (_, i) => <motion.span key={i} className="absolute" style={{ left: `${(i * 37) % 100}%`, top: -50 }} animate={{ y: "115vh", rotate: 540 }} transition={{ duration: 1.3 + (i % 5) * 0.25, delay: (i % 12) * 0.09, ease: "easeIn" }}><Coin size={24 + (i % 4) * 9} /></motion.span>)}</div>}<Coin size={150} className="relative" /></>;
}
const DEAL_FX: Record<string, (p: { reduce: boolean }) => JSX.Element> = { chest: Chest, stars: Stars, rain: Rain };

/** Full-screen celebration, shown once per correct flag, for as long as the sound plays. */
export function DealPopup({ trigger, points, title, text, effect = "chest", seconds = 2.6 }: { trigger: number; points: number; title: string; text?: string; effect?: string; seconds?: number }) {
  const [show, setShow] = useState(false);
  const reduce = !!useReducedMotion();
  const started = useRef(0);
  useOnBump(trigger, () => { started.current = performance.now(); setShow(true); });
  useEffect(() => {
    if (!show) return;
    const id = setTimeout(() => setShow(false), Math.max(0, seconds * 1000 - (performance.now() - started.current) - 300));
    return () => clearTimeout(id);
  }, [show, seconds, trigger]);
  const Fx = DEAL_FX[effect] ?? Chest;
  return createPortal(
    <AnimatePresence>
      {show && (
        <motion.div key={trigger} className="pointer-events-none fixed inset-0 z-[80] grid place-items-center overflow-hidden bg-deep/75" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} role="status" data-effect={effect}>
          <div className="flex flex-col items-center px-4 text-center">
            <Fx reduce={reduce} />
            <motion.p className="inked mt-3 font-display text-[clamp(40px,8vw,88px)] leading-none" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.4, type: "spring", stiffness: 340, damping: 13 }}>{text?.trim() || "MISCHIEF MANAGED!"}</motion.p>
            <motion.p className="mt-4 inline-flex items-center gap-2 rounded-xl border-4 border-deep bg-brass px-5 py-2 font-display text-[30px] text-[#4A2D00]" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6 }}><Coin size={32} /> +{points}</motion.p>
            <p className="mt-3 text-[17px] font-bold text-white">{title}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>, document.body);
}
