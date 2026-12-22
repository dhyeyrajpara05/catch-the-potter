import type { ThemeKey } from "../data/types";

/** The class each challenge belongs to: its card colour, icon and one-line description. */
export const THEME_INFO: Record<ThemeKey, { label: string; tint: string; ink: string; fact: string }> = {
  runes: { label: "Ancient Runes", tint: "#E9DDF7", ink: "#5E2C90", fact: "Ciphers, encodings and secret writing." },
  divination: { label: "Divination", tint: "#D9E9FB", ink: "#1D5596", fact: "Finding the truth in public places." },
  potions: { label: "Potions", tint: "#D9F2E0", ink: "#1B6B3C", fact: "Mixing, decoding and distilling data." },
  defence: { label: "Defence Against the Dark Arts", tint: "#FBDDD8", ink: "#9A2A1F", fact: "Breaking things safely, then fixing them." },
  arithmancy: { label: "Arithmancy", tint: "#FFEEC2", ink: "#7D5200", fact: "Numbers, records and things that don't add up." },
  creatures: { label: "Care of Magical Creatures", tint: "#F3E3D2", ink: "#7A4518", fact: "Hidden things, odd files and stranger formats." },
};
const ART: Record<ThemeKey, JSX.Element> = {
  runes: <><path d="M14 8h36l4 12v34a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V20z" fill="#A9A3B8" /><path d="M22 20v28M22 20l9 8M22 30l9 8M42 20v28M42 34l-7-7M42 34l-7 7" fill="none" /></>,
  divination: <><circle cx="32" cy="28" r="20" fill="#8FC6FF" /><path d="M16 50h32l4 8H12z" fill="#8A4A1E" /><path d="M20 24a13 13 0 0 1 10-9" fill="none" stroke="#fff" /><path d="m34 24 2.500 5 5.500.800-4 3.900 1 5.500-5-2.600-5 2.600 1-5.500-4-3.900 5.500-.800z" fill="#FFE27A" strokeWidth="2.200" /></>,
  potions: <><path d="M25 6h14v14l13 26a8 8 0 0 1-7 12H19a8 8 0 0 1-7-12l13-26z" fill="#E8F6FF" /><path d="M18.500 36h27L52 48a7 7 0 0 1-7 10H19a7 7 0 0 1-7-10z" fill="#3FB968" /><path d="M22 6h20" /><circle cx="27" cy="46" r="3.500" fill="#C8F5D6" strokeWidth="2" /><circle cx="38" cy="42" r="2.500" fill="#C8F5D6" strokeWidth="2" /></>,
  defence: <><path d="M32 5 54 12v17c0 15-10 23-22 28C20 52 10 44 10 29V12z" fill="#E4543F" /><path d="M35 15 22 34h9l-3 15 15-20h-9z" fill="#FFE27A" /></>,
  arithmancy: <><rect x="9" y="8" width="46" height="48" rx="6" fill="#FFC83D" /><path d="M9 24h46M24 8v48" strokeWidth="2.500" /><path d="M31 33h16M31 41h16M31 49h10M14 33h5M14 41h5M14 49h5M31 16h16" /></>,
  creatures: <><path d="M8 40c0-14 11-22 24-22s24 8 24 22c0 9-10 16-24 16S8 49 8 40z" fill="#C98A4B" /><path d="M16 23 12 7l13 11M48 23l4-16-13 11" fill="#C98A4B" /><circle cx="23" cy="36" r="5" fill="#fff" /><circle cx="41" cy="36" r="5" fill="#fff" /><circle cx="24" cy="37" r="1.500" fill="#1a1430" /><circle cx="40" cy="37" r="1.500" fill="#1a1430" /><path d="M25 47c4 3 10 3 14 0" fill="none" /></>,
};
export function ThemeArt({ theme, size = 64 }: { theme: ThemeKey; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 64 64" fill="none" stroke="#1a1430" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ART[theme] ?? ART.runes}</svg>;
}
