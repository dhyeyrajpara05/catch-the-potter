import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EFFECTS } from "../data/sounds";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const MUTE_KEY = "ctp:muted";

export function isMuted() {
  try { return localStorage.getItem(MUTE_KEY) === "1"; } catch { return false; }
}

export function useMute(): [boolean, () => void] {
  const [muted, setMuted] = useState(isMuted);
  const toggle = () => {
    const next = !muted;
    setMuted(next);
    try { localStorage.setItem(MUTE_KEY, next ? "1" : "0"); } catch { /* storage blocked */ }
  };
  return [muted, toggle];
}

/** Calls `fn` only when `trigger` goes up after the component has mounted, never on (re)mount. */
export function useOnBump(trigger: number, fn: () => void | (() => void)) {
  const last = useRef(trigger);
  useEffect(() => {
    if (trigger <= last.current) { last.current = trigger; return; }
    last.current = trigger;
    return fn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);
}

export function pickEffect(want?: string): string {
  if (want && EFFECTS.some((e) => e.id === want)) return want;
  return EFFECTS[Math.floor(Math.random() * EFFECTS.length)].id;
}

type Mood = "wrong" | "lastAttempt" | "outOfAttempts";
export const DEFAULT_TEXT: Record<Mood, string> = { wrong: "Wrong", lastAttempt: "One last try", outOfAttempts: "Out of attempts" };
const QUIPS: Record<Mood, string[]> = {
  wrong: ["Not that flag. Check your notes.", "The portrait shakes its head.", "Swish and flick. Then try again.", "Close? The flag box won't say."],
  lastAttempt: ["One attempt left. Talk to your team first."],
  outOfAttempts: ["No attempts left on this one. On to the next class."],
};

const Cracks = "M200 150 120 60 60 40M120 60 130 0M200 150 90 190 0 180M90 190 60 300M200 150 230 260 200 300M230 260 330 300M200 150 310 130 400 160M310 130 350 40 400 20M200 150 240 70 220 0M240 70 300 60M150 170 160 240M280 140 300 210 390 230";
/** The glass in front of you cracks from the point of impact. */
function FxShatter({ reduce }: { reduce: boolean }) {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="pointer-events-none fixed inset-0 h-full w-full" aria-hidden="true">
      {[["#9cc4ff", 2.4, 0.12], ["#eaf4ff", 1.1, 0.7]].map(([c, w, o]) => <motion.path key={String(c)} d={Cracks} fill="none" stroke={String(c)} strokeWidth={Number(w)} strokeOpacity={Number(o)} vectorEffect={w === 1.1 ? "non-scaling-stroke" : undefined} {...({ initial: { pathLength: reduce ? 1 : 0 }, animate: { pathLength: 1 } } as object)} transition={{ duration: 0.22, ease: "easeOut" }} />)}
    </svg>
  );
}
/** The wand gutters out in a curl of smoke. */
function FxFizzle({ reduce }: { reduce: boolean }) {
  return (
    <div className="relative h-40 w-80" aria-hidden="true">
      <div className="absolute left-0 top-[92%] h-[5px] w-48 origin-right -rotate-[24deg] rounded-full" style={{ background: "linear-gradient(90deg,#1b0f07,#6b4322 30%,#3a2110)", boxShadow: "0 0 12px #000" }} />
      {!reduce && Array.from({ length: 11 }, (_, i) => <motion.span key={i} className="absolute left-[58%] top-[44%] h-24 w-24 rounded-full" style={{ background: "radial-gradient(circle, rgb(178 184 200 / .42), transparent 68%)" }} initial={{ opacity: 0, scale: 0.1 }} animate={{ opacity: [0, 0.9, 0], scale: 1.4 + i * 0.12, x: Math.sin(i * 1.3) * 46, y: -40 - i * 17 }} transition={{ duration: 1.9, delay: i * 0.07 }} />)}
      <motion.span className="absolute left-[56%] top-[42%] h-3 w-3 rounded-full" style={{ background: "#ffb45a", boxShadow: "0 0 30px 12px #ff7a22" }} animate={{ opacity: [1, 0.3, 0.9, 0], scale: [1, 0.6, 0.8, 0] }} transition={{ duration: 0.8 }} />
    </div>
  );
}
/** A red hex forks across the screen. */
function FxHex({ reduce }: { reduce: boolean }) {
  const paths = ["M-10 60 80 90 120 70 190 150 260 120 300 190 410 230", "M190 150 170 210 210 240 180 310", "M120 70 150 20 210 -10", "M260 120 330 90 410 60"];
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="pointer-events-none fixed inset-0 h-full w-full" aria-hidden="true">
      {paths.flatMap((d, i) => [[11, "#ff1e0a", 0.25], [4, "#ff4a2a", 0.7], [1.3, "#fff", 1]].map(([w, c, o]) => <motion.path key={d + w} d={d} fill="none" stroke={String(c)} strokeWidth={Number(w)} strokeLinejoin="round" {...({ initial: { pathLength: reduce ? 1 : 0, opacity: Number(o) }, animate: { pathLength: 1, opacity: reduce ? Number(o) : [Number(o), 0.05, Number(o), Number(o) * 0.4, 0] } } as object)} transition={{ pathLength: { duration: 0.14, delay: i * 0.05 }, opacity: { duration: 1.3, delay: 0.1 } }} />))}
    </svg>
  );
}
const FX: Record<string, (p: { reduce: boolean }) => JSX.Element> = { snap: FxShatter, fizzle: FxFizzle, hex: FxHex };

/** Full-screen pop-up for a wrong flag, shown once per trigger, for as long as its sound lasts. */
export function MemePopup({ trigger, mood, text, effect = "snap", seconds = 2.5 }: { trigger: number; mood: Mood; text?: string; effect?: string; seconds?: number }) {
  const [show, setShow] = useState(false);
  const started = useRef(0);
  const reduce = !!useReducedMotion();
  useOnBump(trigger, () => { started.current = performance.now(); setShow(true); });
  useEffect(() => {
    if (!show) return;
    const id = setTimeout(() => setShow(false), Math.max(0, seconds * 1000 - (performance.now() - started.current) - 300));
    return () => clearTimeout(id);
  }, [show, seconds, trigger]);
  const Fx = FX[effect] ?? FxShatter;
  return createPortal(
    <AnimatePresence>
      {show && (
        <motion.div key={trigger} className="pointer-events-none fixed inset-0 z-[80] grid place-items-center overflow-hidden bg-black/75" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} role="alert" data-effect={effect}>
          <div className="flex flex-col items-center px-4 text-center">
            <Fx reduce={reduce} />
            <motion.p className="relative font-display text-[clamp(38px,7.5vw,92px)] font-bold leading-none text-[#FFE0D2] [text-shadow:0_0_18px_#ff3a12,0_0_70px_#c01500,0_3px_4px_#000]" initial={{ opacity: 0, scale: 1.25, filter: "blur(12px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} transition={{ duration: 0.45, delay: 0.12 }}>{text?.trim() || (mood === "wrong" ? { snap: "The charm breaks", fizzle: "Nothing happens", hex: "It backfires" }[effect] : undefined) || DEFAULT_TEXT[mood]}</motion.p>
            <p className="relative mt-5 text-[20px] italic text-[#E7D9BA]">{QUIPS[mood][trigger % QUIPS[mood].length]}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>, document.body);
}

// ---------------------------------------------------------------- cue playback
const clips = new Map<string, HTMLAudioElement>();
let stopTimer: ReturnType<typeof setTimeout> | null = null;
let playing: HTMLAudioElement | null = null;

/** Loads a clip ahead of time so it starts instantly. */
export function preloadSound(src: string | null) {
  if (!src || clips.has(src)) return;
  try { const a = new Audio(src); a.preload = "auto"; clips.set(src, a); } catch { /* no audio */ }
}

/** Seconds a clip lasts (its real length, at most `cap`). Waits briefly for the file's details if needed. */
export async function clipSeconds(src: string | null, cap: number): Promise<number> {
  const max = Math.max(1, cap);
  if (!src) return max;
  let a = clips.get(src);
  if (!a) { try { a = new Audio(src); a.preload = "metadata"; clips.set(src, a); } catch { return max; } }
  const el = a;
  if (!Number.isFinite(el.duration) || el.duration <= 0) {
    await new Promise<void>((done) => {
      const t = setTimeout(done, 1500);
      el.addEventListener("loadedmetadata", () => { clearTimeout(t); done(); }, { once: true });
      el.addEventListener("error", () => { clearTimeout(t); done(); }, { once: true });
    });
  }
  return Number.isFinite(el.duration) && el.duration > 0 ? Math.min(el.duration, max) : max;
}

/**
 * Plays a sound for at most `seconds`, fading out so it ends exactly then. `src` null means a generated
 * sound (`synth`) or nothing. Respects the player's mute switch. Stops whatever was playing before.
 * Resolves with how long the sound lasts, so a pop-up can stay up for exactly that long (also when muted).
 */
export function playSound(src: string | null, seconds: number, synth?: () => void): Promise<number> {
  const length = clipSeconds(src, seconds);
  if (playing) { playing.pause(); playing = null; }
  if (stopTimer) clearTimeout(stopTimer);
  if (isMuted()) return length;
  if (!src) { synth?.(); return length; }
  try {
    let a = clips.get(src);
    if (!a) { a = new Audio(src); clips.set(src, a); }
    a.currentTime = 0;
    a.volume = 0.9;
    playing = a;
    void a.play().catch(() => synth?.());
    const el = a;
    void length.then((len) => {
      if (playing !== el) return;
      // Fade over the last 0.3 s so the sound stops on the same beat as the pop-up.
      stopTimer = setTimeout(() => {
        let v = el.volume;
        const fade = setInterval(() => {
          v -= 0.15;
          if (v <= 0.05) { clearInterval(fade); el.pause(); } else el.volume = v;
        }, 40);
      }, Math.max(0, len - 0.3) * 1000);
    });
  } catch { synth?.(); }
  return length;
}
