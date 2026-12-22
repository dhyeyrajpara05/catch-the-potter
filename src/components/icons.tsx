import type { HouseId } from "../data/war";

type P = { size?: number; className?: string };
const S = ({ size = 22, className = "", children }: P & { children: React.ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden="true">{children}</svg>
);
export const Coin = (p: P) => <S {...p}><circle cx="16" cy="17" r="13" fill="#9A5E00" /><circle cx="16" cy="15" r="13" fill="#FFC83D" stroke="#7A4A00" strokeWidth="2" /><circle cx="16" cy="15" r="8.6" fill="none" stroke="#D8930C" strokeWidth="2" /><path d="M16 9.4l1.7 3.6 3.9.5-2.9 2.7.8 3.9-3.5-1.9-3.5 1.9.8-3.9-2.9-2.7 3.9-.5z" fill="#fff3b8" /></S>;
export const ShieldIcon = (p: P) => <S {...p}><path d="M16 2 28 6v9c0 8-5.4 12.8-12 15C9.4 27.8 4 23 4 15V6z" fill="#58C6FF" stroke="#0F3F70" strokeWidth="2.4" strokeLinejoin="round" /><path d="M16 5.6V26c-5-2-8.6-5.500-8.600-11V8.500z" fill="#A8E3FF" /></S>;
export const Helmet = (p: P) => <S {...p}><path d="M5 18C5 9 10 5 16 5s11 4 11 13v9H5z" fill="#B9C4D1" stroke="#2C3446" strokeWidth="2.4" strokeLinejoin="round" /><path d="M9 16h14v4H9z" fill="#2C3446" /><path d="M16 5c0-3 3-4 6-3-1 3-3 4-6 4z" fill="#E2452F" stroke="#2C3446" strokeWidth="1.600" /></S>;
export const CastleIcon = (p: P) => <S {...p}><path d="M4 29V13h4V9h4v4h8V9h4v4h4v16z" fill="#E8DCC4" stroke="#3B2A18" strokeWidth="2.200" strokeLinejoin="round" /><path d="M5.500 9.500 10 3l4.500 6.500zM17.500 9.500 22 3l4.500 6.500z" fill="#D8382D" stroke="#3B2A18" strokeWidth="2" strokeLinejoin="round" /><path d="M13 29v-6a3 3 0 0 1 6 0v6z" fill="#7A4A25" stroke="#3B2A18" strokeWidth="2" /></S>;
export const Wand = (p: P) => <S {...p}><path d="M4 28 20 12" stroke="#3B2412" strokeWidth="6" strokeLinecap="round" /><path d="M4 28 20 12" stroke="#A5662F" strokeWidth="3" strokeLinecap="round" /><path d="m23 2 1.800 4.700L29.500 8.500 24.800 10.300 23 15l-1.800-4.700L16.500 8.500l4.700-1.800z" fill="#FFE27A" stroke="#8A5A00" strokeWidth="1.500" strokeLinejoin="round" /></S>;
export const Scroll = (p: P) => <S {...p}><path d="M8 5h17v20a4 4 0 0 1-4 4H8z" fill="#FBEBC6" stroke="#5B3B14" strokeWidth="2.200" strokeLinejoin="round" /><path d="M8 5a3.500 3.500 0 0 0-3.500 3.500V11H8zM12 12h9M12 17h9M12 22h6" fill="none" stroke="#5B3B14" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" /></S>;
export const Book = (p: P) => <S {...p}><path d="M5 5h19a3 3 0 0 1 3 3v20H8a3 3 0 0 1-3-3z" fill="#8A3FBF" stroke="#2E1046" strokeWidth="2.200" strokeLinejoin="round" /><path d="M8 23h19v5H8a2.500 2.500 0 0 1 0-5z" fill="#FFF3D6" stroke="#2E1046" strokeWidth="2" /><path d="m16 8 1.700 3.500 3.800.500-2.800 2.700.700 3.800-3.400-1.800-3.400 1.800.700-3.800-2.800-2.700 3.800-.500z" fill="#FFD65C" /></S>;
export const Hammer = (p: P) => <S {...p}><path d="m17 15-11 11" stroke="#3B2412" strokeWidth="7" strokeLinecap="round" /><path d="m17 15-11 11" stroke="#C07F3C" strokeWidth="3.600" strokeLinecap="round" /><path d="m13 7 5-4 11 11-4 5z" fill="#AAB6C4" stroke="#2C3446" strokeWidth="2.200" strokeLinejoin="round" /></S>;
export const Swords = (p: P) => <S {...p}><g stroke="#2C3446" strokeWidth="2" strokeLinejoin="round"><path d="M4 3h5l14 15-4 4L4 8z" fill="#DDE6EF" /><path d="M28 3h-5L9 18l4 4L28 8z" fill="#F4F8FC" /><path d="m21 24 4-5 4 7-3 3zM11 24l-4-5-4 7 3 3z" fill="#E0A030" /></g></S>;
export const MapIcon = (p: P) => <S {...p}><path d="m3 7 8-3 10 3 8-3v21l-8 3-10-3-8 3z" fill="#FBEBC6" stroke="#5B3B14" strokeWidth="2.200" strokeLinejoin="round" /><path d="M11 4v21M21 7v21" stroke="#5B3B14" strokeWidth="1.600" /><path d="m13.500 13 5 5m0-5-5 5" stroke="#D23A2E" strokeWidth="2.600" strokeLinecap="round" /></S>;
export const Eye = (p: P) => <S {...p}><path d="M2 16C6 9 11 6 16 6s10 3 14 10c-4 7-9 10-14 10S6 23 2 16z" fill="#fff" stroke="#2C3446" strokeWidth="2.200" /><circle cx="16" cy="16" r="6" fill="#4FB7FF" stroke="#2C3446" strokeWidth="2" /><circle cx="16" cy="16" r="2.500" fill="#1a2030" /></S>;
export const Home = (p: P) => <S {...p}><path d="M4 16 16 5l12 11v12H4z" fill="#FFE3A8" stroke="#3B2A18" strokeWidth="2.200" strokeLinejoin="round" /><path d="M2 17 16 4l14 13" fill="none" stroke="#C8322B" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></S>;

export const HOUSE: Record<HouseId, { name: string; motto: string; a: string; b: string; ink: string }> = {
  gryffindor: { name: "Gryffindor", motto: "Bold first, clever second.", a: "#C8322B", b: "#F5B92E", ink: "#fff" },
  slytherin: { name: "Slytherin", motto: "Patience, then the perfect strike.", a: "#1F9A5A", b: "#DCE4E8", ink: "#fff" },
  ravenclaw: { name: "Ravenclaw", motto: "Think twice, solve once.", a: "#2F62C9", b: "#D99A4E", ink: "#fff" },
  hufflepuff: { name: "Hufflepuff", motto: "Steady hands build tall towers.", a: "#FFC62B", b: "#3A2A18", ink: "#3A2A18" },
};
/** Our own house badge: a two-colour shield with the initial and a gem. Not a copy of any official crest. */
export function Badge({ house, size = 40, level }: { house: HouseId; size?: number; level?: number }) {
  const h = HOUSE[house];
  return (
    <svg width={size} height={size * 1.12} viewBox="0 0 50 56" className="shrink-0" role="img" aria-label={`${h.name}${level === undefined ? "" : `, castle level ${level}`}`}>
      <path d="M25 2.500 46 9v18c0 14-9 22.500-21 26.500C13 49.500 4 41 4 27V9z" fill={h.a} stroke="#1a1430" strokeWidth="3.500" strokeLinejoin="round" />
      <path d="M25 7 42 12v15c0 11-7 18-17 21.500z" fill="#000" opacity=".14" />
      <path d="M25 6.500 42.300 12v15.500c0 11.200-7 17.800-17.300 21.500C14.700 45.300 7.700 38.700 7.700 27.500V12z" fill="none" stroke={h.b} strokeWidth="2.200" />
      <text x="25" y="36" textAnchor="middle" fontFamily="Lilita One" fontSize={level !== undefined ? 27 : 26} fill={h.ink} stroke={h.ink === "#fff" ? "#1a1430" : "none"} strokeWidth="4" style={{ paintOrder: "stroke" }}>{level ?? h.name[0]}</text>
    </svg>
  );
}

export const SPELL_LOOK: Record<string, { c: string; d: string }> = {
  expelliarmus: { c: "#FF5A4D", d: "M18 3 7 18h7l-2 11 13-17h-8z" },
  stupefy: { c: "#FF3B7A", d: "m16 3 3.500 9H29l-7.500 5.700L24.300 28 16 21.800 7.700 28l2.800-10.300L3 12h9.500z" },
  incendio: { c: "#FF8A1F", d: "M17 2c1 6 8 8 8 16a9 9 0 0 1-18 0c0-4 2-6 4-9 1 3 2 4 3 4 1-4 0-7 3-11z" },
  confringo: { c: "#FFB01F", d: "m16 2 3 8 7-4-3 8 7 3-8 3 2 8-7-4-3 7-3-7-6 4 2-8-6-3 7-3-4-8 7 4z" },
  reducto: { c: "#35A7FF", d: "M4 6 14 3l1 10-9 4zM18 4l10 5-6 7-6-3zM5 20l9-4 3 6-7 7zM19 18l9-2-1 11-9-3z" },
  bombarda: { c: "#B06BFF", d: "M13 11a9 9 0 1 0 7 7l3-3-7-7zM23 9c2-2 2-4 5-5" },
  "bombarda-maxima": { c: "#8A3FFC", d: "M10 14a7.500 7.500 0 1 0 6 6l2-2-6-6zM23 4a6 6 0 1 0 6 6l1-2-5-5zM16 8l3 3" },
  fiendfyre: { c: "#FF4A12", d: "M16 1c0 5 4 6 4 10 2-1 2-3 2-5 5 5 6 9 6 13a12 11 0 0 1-24 0c0-5 3-7 4-11 2 1 3 3 3 5 3-3 5-6 5-12z" },
};
export function SpellIcon({ id, size = 34 }: { id: string; size?: number }) {
  const s = SPELL_LOOK[id] ?? SPELL_LOOK.stupefy;
  return <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true"><path d={s.d} fill={s.c} stroke="#1a1430" strokeWidth="2.200" strokeLinejoin="round" strokeLinecap="round" /></svg>;
}
