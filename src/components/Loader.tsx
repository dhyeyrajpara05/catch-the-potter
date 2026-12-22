import { motion } from "framer-motion";
import { useEffect, useState } from "react";

const LINES = ["Lighting the candles", "Counting the Galleons", "Waking the portraits", "Raising the drawbridge"];

/** Full-screen loading page: a castle stacks itself up, block by block. */
export function Loader({ done }: { done: boolean }) {
  const [line, setLine] = useState(0);
  useEffect(() => { const id = setInterval(() => setLine((l) => (l + 1) % LINES.length), 900); return () => clearInterval(id); }, []);
  const part = (d: string, fill: string, i: number) => <motion.path key={i} d={d} fill={fill} stroke="#1a1430" strokeWidth="5" strokeLinejoin="round" initial={{ y: -90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.13, type: "spring", stiffness: 420, damping: 17 }} />;
  return (
    <motion.div className="sky fixed inset-0 z-[100] grid place-items-center overflow-hidden" role="status" aria-live="polite" exit={{ y: "-100%", transition: { duration: 0.5, ease: [0.7, 0, 0.3, 1] } }}>
      <div className="flex flex-col items-center px-6 text-center">
        <svg viewBox="0 0 260 210" className="w-[min(66vw,280px)]" aria-hidden="true">
          <ellipse cx="130" cy="186" rx="122" ry="21" fill="#8FD14F" stroke="#1a1430" strokeWidth="5" />
          {part("M40 112h180v72H40z", "#E2D6BF", 0)}{part("M20 88h46v96H20zM194 88h46v96h-46z", "#D3C5AA", 1)}{part("M100 62h60v122h-60z", "#E2D6BF", 2)}{part("M12 90 43 40l31 50zM186 90l31-50 31 50z", "#2F6FD0", 3)}{part("M90 64 130 4l40 60z", "#C8322B", 4)}{part("M112 184v-34a18 18 0 0 1 36 0v34z", "#8A4A1E", 5)}{part("M121 82h18v24h-18zM36 108h14v20H36zM210 108h14v20h-14z", "#FFDF7A", 6)}
        </svg>
        <p className="inked mt-5 font-display text-[clamp(40px,9vw,76px)] leading-none">Catch the Potter</p>
        <p className="mt-4 text-[18px] font-extrabold text-[#1C2A55]">{done ? "Gates open" : LINES[line]}</p>
      </div>
    </motion.div>
  );
}
