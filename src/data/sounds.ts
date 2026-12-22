/** Built-in sounds and the default meme moments. Shared by the server and the browser. */
import type { Cue, CueKey, Soundboard } from "./types";

export const BUILTIN_SOUNDS: { ref: string; name: string; file?: string }[] = [
  { ref: "builtin:faaah", name: "FAAAAH", file: "sounds/faaah.mp3" },
  { ref: "builtin:abhi-maza", name: "Abhi maza aayega", file: "sounds/abhi-maza.mp3" },
  { ref: "builtin:game-over", name: "Game over", file: "sounds/game-over.mp3" },
  { ref: "builtin:deal", name: "Galleons (generated)" },
  { ref: "builtin:snap", name: "Breaking charm (generated)" },
];

export const CUE_LABELS: Record<CueKey, { title: string; when: string; defaultText: string }> = {
  wrong: { title: "Wrong flag", when: "Any wrong guess (when more than one attempt is left, or attempts are unlimited)", defaultText: "The charm breaks" },
  lastAttempt: { title: "Last attempt left", when: "A wrong guess that leaves the team exactly one attempt", defaultText: "One last try" },
  outOfAttempts: { title: "Out of attempts", when: "The wrong guess that uses the team's final attempt", defaultText: "Out of attempts" },
  correct: { title: "Correct flag", when: "The team captures the flag", defaultText: "Mischief managed" },
};
export const CUE_KEYS = Object.keys(CUE_LABELS) as CueKey[];

export function defaultSoundboard(): Soundboard {
  return {
    cues: {
      wrong: { sound: "builtin:snap", text: "", seconds: 3 },
      lastAttempt: { sound: "builtin:snap", text: "", seconds: 3 },
      outOfAttempts: { sound: "builtin:game-over", text: "", seconds: 5 },
      correct: { sound: "builtin:deal", text: "", seconds: 3 },
    },
    sounds: [],
  };
}

/** The cue that applies to a challenge: its own override, else the event default. */
export function cueFor(board: Soundboard, cues: Partial<Record<CueKey, Cue>> | undefined, key: CueKey): Cue {
  return cues?.[key] ?? board.cues[key];
}

export const MAX_SOUND_BYTES = 600 * 1024;

/** Wrong-flag pop-up animations. "random" picks a different one each time. */
export const EFFECTS: { id: string; name: string }[] = [
  { id: "snap", name: "Shattered glass" },
  { id: "fizzle", name: "Wand fizzle" },
  { id: "hex", name: "Red hex" },
];

/** Correct-flag pop-up animations. "random" picks a different one each time. */
export const DEAL_EFFECTS: { id: string; name: string }[] = [
  { id: "light", name: "Silver light" },
  { id: "embers", name: "Golden embers" },
  { id: "rain", name: "Galleon rain" },
];
export const effectsFor = (key?: CueKey) => (key === "correct" ? DEAL_EFFECTS : EFFECTS);
/** A saved animation choice for this moment, or "random" if it isn't one of that moment's animations. */
export const cleanEffect = (e: unknown, key?: CueKey): string => (typeof e === "string" && effectsFor(key).some((x) => x.id === e) ? e : "random");
