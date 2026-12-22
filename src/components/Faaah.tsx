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
export const DEFAULT_TEXT: Record<Mood, string> = { wrong: "SNAP!", lastAttempt: "ONE LAST TRY", outOfAttempts: "WAND SNAPPED" };
const QUIPS: Record<Mood, string[]> = {
  wrong: ["Not that flag. Check your notes.", "The portrait shakes its head.", "Swish and flick. Then try again.", "Close? The flag box won't say."],
  lastAttempt: ["One attempt left. Talk to your team first."],
  outOfAttempts: ["No attempts left on this one. On to the next class."],
};

/** A hand of cards that blows itself apart. */
function FxSnap({ reduce }: { reduce: boolean }) {
  return (
    <div className="relative h-44 w-72" aria-hidden="true">
      {[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i - 3) * 17; return (
        <motion.span key={i} className="absolute left-1/2 top-6 -ml-10 grid h-32 w-20 place-items-center rounded-lg border-4 border-deep bg-white font-display text-[34px]" style={{ color: i % 2 ? "#D23A2E" : "rgb(var(--deep))", transformOrigin: "50% 130%" }}
          initial={{ rotate: 0, scale: 0.6 }} animate={reduce ? { rotate: a, scale: 1 } : { rotate: [0, a, a * 1.1, a * 6], x: [0, 0, 0, (i - 3) * 130], y: [0, 0, 0, -160 + Math.abs(i - 3) * 60], scale: [0.6, 1, 1.05, 0.7], opacity: [1, 1, 1, 0] }} transition={{ duration: 1.3, times: [0, 0.2, 0.36, 1] }}>{["♠", "★", "♣", "?", "♦", "★", "♥"][i]}</motion.span>); })}
      {!reduce && Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * 6.28; return <motion.span key={i} className="absolute left-1/2 top-1/2 h-4 w-4 rounded-sm" style={{ background: i % 2 ? "#FFC83D" : "#FF7A2E" }} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: [0, 1, 0], scale: [0, 1.6, 0.4], x: Math.cos(a) * 240, y: Math.sin(a) * 150, rotate: 260 }} transition={{ duration: 0.8, delay: 0.45 }} />; })}
    </div>
  );
}
/** A wand that coughs grey smoke instead of a spell. */
function FxFizzle({ reduce }: { reduce: boolean }) {
  return (
    <div className="relative h-44 w-72" aria-hidden="true">
      <motion.svg viewBox="0 0 200 120" className="absolute inset-0 h-full w-full" animate={reduce ? {} : { rotate: [0, -8, 6, -4, 0] }} transition={{ duration: 0.5 }}><path d="M20 105 120 45" stroke="#1a1430" strokeWidth="17" strokeLinecap="round" /><path d="M20 105 120 45" stroke="#A5662F" strokeWidth="9" strokeLinecap="round" /><path d="M20 105 45 90" stroke="#5B3214" strokeWidth="11" strokeLinecap="round" /></motion.svg>
      {[0, 1, 2, 3, 4].map((i) => <motion.span key={i} className="absolute left-[58%] top-[34%] rounded-full bg-fin-300" style={{ width: 26 + i * 9, height: 26 + i * 9 }} initial={{ opacity: 0, scale: 0.2 }} animate={{ opacity: [0, 0.95, 0], scale: [0.2, 1, 1.5], x: 18 + i * 16, y: -30 - i * 26 }} transition={{ duration: 1.5, delay: i * 0.13 }} />)}
    </div>
  );
}
/** The caster, briefly, as a toad. */
function FxToad({ reduce }: { reduce: boolean }) {
  return (
    <motion.svg viewBox="0 0 200 150" className="h-44 w-72" aria-hidden="true" initial={{ scale: 0, rotate: -40 }} animate={reduce ? { scale: 1, rotate: 0 } : { scale: [0, 1.15, 1], rotate: 0, y: [0, 0, 0, -46, 0, -20, 0] }} transition={{ duration: 1.5 }}>
      <g stroke="#1a1430" strokeWidth="5" strokeLinejoin="round"><path d="M38 128c-22 4-26-16-8-24M162 128c22 4 26-16 8-24" fill="#6FA83A" /><path d="M30 104c0-36 34-54 70-54s70 18 70 54-34 32-70 32-70 4-70-32z" fill="#8CC84B" /><circle cx="66" cy="46" r="20" fill="#8CC84B" /><circle cx="134" cy="46" r="20" fill="#8CC84B" /><circle cx="66" cy="45" r="11" fill="#fff" /><circle cx="134" cy="45" r="11" fill="#fff" /><path d="M56 96q44 24 88 0" fill="none" strokeLinecap="round" /></g>
      <circle cx="69" cy="47" r="5.500" fill="#1a1430" /><circle cx="131" cy="47" r="5.500" fill="#1a1430" /><g fill="#6FA83A"><circle cx="56" cy="116" r="6" /><circle cx="146" cy="114" r="7" /><circle cx="100" cy="66" r="5" /></g>
    </motion.svg>
  );
}
const FX: Record<string, (p: { reduce: boolean }) => JSX.Element> = { snap: FxSnap, fizzle: FxFizzle, toad: FxToad };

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
  const Fx = FX[effect] ?? FxSnap;
  return createPortal(
    <AnimatePresence>
      {show && (
        <motion.div key={trigger} className="pointer-events-none fixed inset-0 z-[80] grid place-items-center overflow-hidden bg-deep/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} role="alert" data-effect={effect}>
          <div className="flex flex-col items-center px-4 text-center">
            <Fx reduce={reduce} />
            <motion.p className="inked font-display text-[clamp(52px,11vw,120px)] leading-none" initial={{ scale: 0.3, rotate: -9 }} animate={{ scale: 1, rotate: -4 }} transition={{ type: "spring", stiffness: 420, damping: 11, delay: 0.3 }}>{text?.trim() || (mood === "wrong" ? { snap: "SNAP!", fizzle: "FIZZLE!", toad: "CROAK!" }[effect] : undefined) || DEFAULT_TEXT[mood]}</motion.p>
            <p className="mt-5 rounded-xl bg-white px-4 py-2 text-[17px] font-bold text-deep">{QUIPS[mood][trigger % QUIPS[mood].length]}</p>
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
