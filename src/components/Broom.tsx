import { useId } from "react";
import { HOUSE } from "./icons";
import type { HouseId } from "../data/war";

/** An original hooded rider on a broom, in the team's house colours. */
export function BroomRider({ house, width = 104, still }: { house: HouseId; width?: number; still?: boolean }) {
  const h = HOUSE[house], id = `br${useId()}`;
  return (
    <svg width={width} height={width * 0.62} viewBox="0 0 130 80" aria-hidden="true" className="overflow-visible">
      <defs>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2=".4"><stop offset="0" stopColor={h.dark} /><stop offset=".55" stopColor={h.a} /><stop offset="1" stopColor={h.a} /></linearGradient>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#C58A4A" /><stop offset="1" stopColor="#4E2C10" /></linearGradient>
        <linearGradient id={`${id}t`} x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#D9A85A" /><stop offset="1" stopColor="#6B451B" /></linearGradient>
      </defs>
      {/* the tail of the broom */}
      <path d="M44 53C30 48 16 47 0 52c7 2 8 3 3 5 7 1 8 3 4 6 7-1 9 1 8 4 10-1 21-5 31-10z" fill={`url(#${id}t)`} />
      <path d="M42 54 8 55M43 55 13 61M41 53 14 50" stroke="#5a3712" strokeWidth="1" />
      <path d="M40 51l6-1 2 7-6 2z" fill={h.b} stroke="#2a1806" strokeWidth=".7" />
      {/* cape streaming behind */}
      <path className={still ? "" : "cape"} d="M78 22C62 16 50 24 34 17c4 6 1 9-10 12 8 3 7 7 1 12 18 2 34 1 48 7l12-10z" fill={`url(#${id}c)`} />
      <path className={still ? "" : "cape"} d="M76 26C62 22 52 28 38 25M74 34c-14-3-26 0-40 0" stroke="#000" strokeOpacity=".28" strokeWidth="1.600" fill="none" />
      <path d="M42 55C70 53 98 47 128 38" stroke={`url(#${id}w)`} strokeWidth="4.600" strokeLinecap="round" fill="none" />
      {/* leg and boot hooked back */}
      <path d="M78 44c-3 8-9 13-20 14" stroke="#1b1720" strokeWidth="8" strokeLinecap="round" fill="none" /><path d="M60 54c-6 0-10 2-12 7l11 1z" fill="#4a2c14" />
      {/* body leaning into the wind */}
      <path d="M80 20c12-1 20 8 19 18-2 7-12 11-24 10-6-8-6-21 5-28z" fill={h.a} /><path d="M80 20c-8 8-9 19-5 28 6 0 9-1 12-2-5-8-6-17-1-25z" fill={h.dark} fillOpacity=".55" />
      <path d="M90 29c5 5 11 9 19 12" stroke={h.a} strokeWidth="8" strokeLinecap="round" fill="none" /><path d="M90 32c5 4 11 8 18 11" stroke="#000" strokeOpacity=".25" strokeWidth="2" fill="none" /><circle cx="111" cy="42" r="4" fill="#5b3a1c" />
      {/* hood, face in shadow, and a striped scarf */}
      <path d="M79 22C74 8 84 0 95 3c7 2 10 8 9 14-1 6-6 9-12 9-6 1-11 0-13-4z" fill={h.a} /><path d="M94 7c7 0 9 6 8 11-2 4-7 6-11 4-3-5-2-12 3-15z" fill="#1a1012" /><path d="M96 10c4 1 5 5 4 8-2 3-5 3-7 2-1-4 0-8 3-10z" fill="#D9A47A" />
      <path d="M80 23c6 4 13 5 20 1" stroke={h.b} strokeWidth="5" strokeLinecap="round" fill="none" /><path className={still ? "" : "cape"} d="M81 24C72 18 66 20 56 13" stroke={h.b} strokeWidth="4.500" strokeLinecap="round" fill="none" strokeDasharray="6 3" />
      <path d="M84 7c4-4 10-5 15-2" stroke="#fff" strokeOpacity=".45" strokeWidth="1.400" fill="none" />
    </svg>
  );
}

/** The prize: a two-handled gold cup. */
export function Cup({ size = 120 }: { size?: number }) {
  const id = `cup${useId()}`;
  return (
    <svg width={size} height={size * 1.25} viewBox="0 0 100 125" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#6d4710" /><stop offset=".25" stopColor="#F9E3A4" /><stop offset=".45" stopColor="#D79E33" /><stop offset=".7" stopColor="#8d5d16" /><stop offset=".88" stopColor="#F2CD78" /><stop offset="1" stopColor="#6d4710" /></linearGradient></defs>
      <path d="M22 22C2 18 2 52 32 58M78 22c20-4 20 30-10 36" fill="none" stroke={`url(#${id})`} strokeWidth="6" strokeLinecap="round" />
      <path d="M18 10h64c1 34-7 58-26 64v14c0 4 12 6 16 12H28c4-6 16-8 16-12V74C25 68 17 44 18 10z" fill={`url(#${id})`} /><ellipse cx="50" cy="10" rx="32" ry="5" fill="#3d2507" /><ellipse cx="50" cy="10" rx="32" ry="5" fill="none" stroke="#FBE7AF" strokeWidth="1.500" />
      <path d="M22 102h56l5 16H17z" fill="#2b1a08" stroke="#8d5d16" /><path d="M28 34c14 6 30 6 44 0" stroke="#7b5012" strokeWidth="1.500" fill="none" /><path d="m50 38 4 8 9 1-7 6 2 9-8-4-8 4 2-9-7-6 9-1z" fill="#FFF1C4" fillOpacity=".85" />
    </svg>
  );
}
