import type { ThemeKey } from "../data/types";

/** The class each challenge belongs to: its card colour, icon and one-line description. */
export const THEME_INFO: Record<ThemeKey, { label: string; tint: string; ink: string; fact: string }> = {
  runes: { label: "Ancient Runes", tint: "#CFC0C8", ink: "#4b2350", fact: "Ciphers, encodings and secret writing." },
  divination: { label: "Divination", tint: "#BCC7CC", ink: "#1f3f5e", fact: "Finding the truth in public places." },
  potions: { label: "Potions", tint: "#BFCBA4", ink: "#22502c", fact: "Mixing, decoding and distilling data." },
  defence: { label: "Defence Against the Dark Arts", tint: "#DDB49B", ink: "#7a1f16", fact: "Breaking things safely, then fixing them." },
  arithmancy: { label: "Arithmancy", tint: "#E3CB87", ink: "#6a4706", fact: "Numbers, records and things that don't add up." },
  creatures: { label: "Care of Magical Creatures", tint: "#D3B98F", ink: "#5f3812", fact: "Hidden things, odd files and stranger formats." },
};
const ART: Record<ThemeKey, string> = {
  runes: "M16 6h32v50l-6-3-10 5-10-5-6 3zM25 16v26M25 16l9 8-9 8M40 18v24M40 26l-6 6M40 34l-6 6",
  divination: "M32 10a18 18 0 1 0 .1 0zM18 46l-4 10h36l-4-10M22 28a11 11 0 0 1 9-10M32 24l2 5 5 1-4 3 1 6-4-3-4 3 1-6-4-3 5-1z",
  potions: "M26 6h12M28 6v16L13 48a7 7 0 0 0 6 10h26a7 7 0 0 0 6-10L36 22V6M18 40h28M26 48h.1M36 46h.1M31 52h.1M32 32h.1",
  defence: "M32 5 53 12v17c0 15-9 23-21 29C20 52 11 44 11 29V12zM35 16 24 34h8l-3 14 12-18h-8z",
  arithmancy: "M32 6a26 26 0 1 0 .1 0zM32 6l22.500 39h-45zM32 58 9.500 19h45zM32 26a6 6 0 1 0 .1 0z",
  creatures: "M14 26c0 14 8 28 18 28s18-14 18-28M14 26 9 8l14 9c5-3 13-3 18 0l14-9-5 18M24 32h.1M40 32h.1M32 40l-3-3h6zM32 40v4M26 48c3 2 9 2 12 0",
};
export function ThemeArt({ theme, size = 64 }: { theme: ThemeKey; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 64 64" className="text-deep" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ART[theme] ?? ART.runes} /></svg>;
}
