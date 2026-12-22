import { useId } from "react";
import type { HouseId } from "../data/war";

type P = { size?: number; className?: string };
/** Engraved line icons: one ink, taken from the surrounding text. */
const S = ({ size = 22, className = "", children }: P & { children: React.ReactNode }) => <svg width={size} height={size} viewBox="0 0 32 32" className={`engraved shrink-0 ${className}`} aria-hidden="true">{children}</svg>;
/** The one icon that keeps its metal: Galleons are always gold. */
export const Coin = ({ size = 22, className = "" }: P) => { const id = `gal${useId()}`; return (
  <svg width={size} height={size} viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden="true">
    <defs><radialGradient id={id} cx=".36" cy=".3" r=".85"><stop offset="0" stopColor="#FFF1BE" /><stop offset=".4" stopColor="#DDAE4B" /><stop offset=".8" stopColor="#8C5E17" /><stop offset="1" stopColor="#5B3A0A" /></radialGradient></defs>
    <circle cx="16" cy="16" r="14" fill={`url(#${id})`} stroke="#4a2f08" strokeWidth="1" /><circle cx="16" cy="16" r="11" fill="none" stroke="#6e4810" strokeWidth="1" /><circle cx="16" cy="16.700" r="11" fill="none" stroke="#FFE9A8" strokeWidth=".6" opacity=".7" />
    <path d="M20 11.500a6 6 0 1 0 .3 8.800V16.500h-4" fill="none" stroke="#5f3d0b" strokeWidth="1.900" strokeLinecap="round" />
  </svg>
); };
export const ShieldIcon = (p: P) => <S {...p}><path d="M16 3 27 6.500v8.500c0 7.500-5 12-11 14C10 27 5 22.500 5 15V6.500z" /><path d="M16 7v18M9 13h14" /></S>;
export const Helmet = (p: P) => <S {...p}><path d="M7 27V15c0-6 4-10 9-10s9 4 9 10v12l-6-3v-7h-6v7z" /><path d="M9 14h14M16 5V2M16 14v3" /></S>;
export const CastleIcon = (p: P) => <S {...p}><path d="M4 28V14l3-6 3 6v14M22 28V14l3-6 3 6v14M10 18h3v-7l3-8 3 8v7h3M13 28v-5a3 3 0 0 1 6 0v5M3 28h26M16 13v2" /></S>;
export const Wand = (p: P) => <S {...p}><path d="M4 28 21 11M4 28l6-4M25 4v6M22 7h6M28 13v3M26.500 14.500h3M17 4v2" /></S>;
export const Scroll = (p: P) => <S {...p}><path d="M9 5h16v19a4 4 0 0 1-4 4H8M9 5a3 3 0 0 0-3 3v3h3zM9 11v13a4 4 0 0 1-4 4 3 3 0 0 1-2-1M13 11h8M13 16h8M13 21h5" /></S>;
export const Book = (p: P) => <S {...p}><path d="M16 8C12 5 8 5 3 6v19c5-1 9-1 13 2 4-3 8-3 13-2V6c-5-1-9-1-13 2zM16 8v19M7 11c2 0 4 0 6 1M7 16c2 0 4 0 6 1M25 11c-2 0-4 0-6 1M25 16c-2 0-4 0-6 1" /></S>;
export const Hammer = (p: P) => <S {...p}><path d="M4 28h24M7 28V17h7v11M14 28V9h6v19M20 28V14h5v14M17 9V4M14 13h6M9 21h3" /></S>;
export const Swords = (p: P) => <S {...p}><path d="M5 4l16 17M27 4 11 21M5 4v4l13 14M27 4v4L14 22M19 24l5-5M8 19l5 5M22 22l5 5M10 22l-5 5" /></S>;
export const MapIcon = (p: P) => <S {...p}><path d="m3 7 8-3 10 3 8-3v21l-8 3-10-3-8 3zM11 4v21M21 7v21" /></S>;
export const Eye = (p: P) => <S {...p}><path d="M2 16c4-6 9-9 14-9s10 3 14 9c-4 6-9 9-14 9S6 22 2 16z" /><circle cx="16" cy="16" r="5" /><circle cx="16" cy="16" r="1.500" /></S>;
export const Home = (p: P) => <S {...p}><path d="M4 15 16 5l12 10M7 13v14h18V13M13 27v-6a3 3 0 0 1 6 0v6" /></S>;

export const HOUSE: Record<HouseId, { name: string; motto: string; a: string; dark: string; b: string; ink: string }> = {
  gryffindor: { name: "Gryffindor", motto: "Bold first, clever second.", a: "#8E1B1B", dark: "#3d0a0a", b: "#D9A441", ink: "#F3E3BD" },
  slytherin: { name: "Slytherin", motto: "Patience, then the perfect strike.", a: "#14613F", dark: "#06281a", b: "#C3CDD0", ink: "#EAF1EC" },
  ravenclaw: { name: "Ravenclaw", motto: "Think twice, solve once.", a: "#22489C", dark: "#0b1a42", b: "#C08F5A", ink: "#E9EDF8" },
  hufflepuff: { name: "Hufflepuff", motto: "Steady hands build tall towers.", a: "#B98612", dark: "#3d2a05", b: "#1c140a", ink: "#1c140a" },
};
/** Our own house badge: enamel on a metal shield, with the initial or castle level. Not a copy of any official crest. */
export function Badge({ house, size = 40, level }: { house: HouseId; size?: number; level?: number }) {
  const h = HOUSE[house], id = `bd${useId()}`;
  return (
    <svg width={size} height={size * 1.14} viewBox="0 0 50 57" className="shrink-0" role="img" aria-label={`${h.name}${level === undefined ? "" : `, castle level ${level}`}`}>
      <defs>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFF0C4" /><stop offset=".35" stopColor="#B88A3C" /><stop offset=".6" stopColor="#6B4A17" /><stop offset="1" stopColor="#E0BC70" /></linearGradient>
        <radialGradient id={`${id}e`} cx=".4" cy=".25" r=".95"><stop offset="0" stopColor={h.a} /><stop offset="1" stopColor={h.dark} /></radialGradient>
      </defs>
      <path d="M25 1.500c6 4 13 5.500 21 5.500v20c0 15-9 23.500-21 28.500C13 50.500 4 42 4 27V7c8 0 15-1.500 21-5.500z" fill={`url(#${id}m)`} stroke="#120c04" strokeWidth="1.200" />
      <path d="M25 6c5.500 3.200 11 4.600 17.500 4.900V27c0 12.500-7.200 19.700-17.500 24.200C14.700 46.700 7.500 39.500 7.500 27V10.900C14 10.600 19.500 9.200 25 6z" fill={`url(#${id}e)`} stroke="#120c04" strokeWidth=".8" />
      <path d="M25 9.500c5 2.700 9.500 3.900 14.500 4.200V27c0 11-6 17-14.500 21-8.500-4-14.500-10-14.500-21V13.700C15.500 13.400 20 12.200 25 9.500z" fill="none" stroke={h.b} strokeWidth=".9" opacity=".85" />
      <text x="25" y="36" textAnchor="middle" fontFamily="Cinzel" fontWeight="700" fontSize="22" fill={h.ink}>{level ?? h.name[0]}</text>
    </svg>
  );
}

export const SPELL_LOOK: Record<string, { c: string; d: string }> = {
  expelliarmus: { c: "#ff5038", d: "M18 3 8 17h7l-3 12 12-16h-7z" },
  stupefy: { c: "#ff3a6e", d: "M16 3v26M3 16h26M7 7l18 18M25 7 7 25" },
  incendio: { c: "#ff8a24", d: "M16 3c1 6 7 8 7 15a7 7 0 0 1-14 0c0-3 1-5 3-7 0 3 1 4 2 4 2-4 0-8 2-12zM16 28v2" },
  confringo: { c: "#ffb42e", d: "M16 11l2-8 2 9 8-4-5 7 7 3-8 2 3 8-7-5-4 7-1-8-8 2 5-6-7-4 8-1-2-8z" },
  reducto: { c: "#49a8ff", d: "M16 4 26 10v12l-10 6-10-6V10zM16 4v10l-6 5M16 14l10 4M10 19l-4-3M13 28l3-14" },
  bombarda: { c: "#b98bff", d: "M16 9a8 8 0 1 0 .1 0zM16 13a4 4 0 0 1 4 4M16 9V4M4 27h4M24 27h4M6 6l3 3M26 6l-3 3" },
  "bombarda-maxima": { c: "#9a5cff", d: "M16 8a8 8 0 1 0 .1 0zM16 3a13 13 0 1 0 .1 0zM16 12a4 4 0 1 0 .1 0z" },
  fiendfyre: { c: "#ff5a1c", d: "M5 24c4 4 14 5 19 0 5-6 1-11-4-11-4 0-6 3-4 5 2 1 4 0 4-1M5 24c-2-5 1-9 4-11 0-4 3-8 8-10-1 4 2 5 5 5M5 24l-2 4" },
};
/** Each spell is a glowing sigil. */
export function SpellIcon({ id, size = 34 }: { id: string; size?: number }) {
  const s = SPELL_LOOK[id] ?? SPELL_LOOK.stupefy;
  return <svg width={size} height={size} viewBox="0 0 32 32" className="shrink-0" style={{ background: "radial-gradient(circle, #1d1a24, #07070c)", borderRadius: "50%", border: "1px solid rgb(217 181 102 / .6)" }} aria-hidden="true"><g transform="translate(5.600 5.600) scale(.65)" fill="none" stroke={s.c} strokeLinecap="round" strokeLinejoin="round"><path d={s.d} strokeWidth="6" opacity=".28" /><path d={s.d} strokeWidth="2" /><path d={s.d} strokeWidth=".7" stroke="#fff" opacity=".8" /></g></svg>;
}
