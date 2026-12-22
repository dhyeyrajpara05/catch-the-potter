import { motion } from "framer-motion";
import { useEffect, useState } from "react";

const LINES = ["Lighting the candles", "Counting the Galleons", "Waking the portraits", "Lowering the drawbridge"];
/** Film-title loading screen: the name surfaces out of the dark while the candles are lit. */
export function Loader({ done }: { done: boolean }) {
  const [line, setLine] = useState(0);
  useEffect(() => { const id = setInterval(() => setLine((l) => (l + 1) % LINES.length), 900); return () => clearInterval(id); }, []);
  return (
    <motion.div className="fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-black" role="status" aria-live="polite" exit={{ opacity: 0, transition: { duration: 0.9 } }}>
      <motion.div className="absolute inset-0" style={{ background: "radial-gradient(55% 45% at 50% 48%, rgb(150 96 34 / .42), transparent 72%)" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.6 }} />
      <div className="relative px-6 text-center">
        <motion.p className="gilt font-display text-[clamp(38px,8.5vw,104px)] font-bold leading-none" initial={{ opacity: 0, letterSpacing: ".34em", filter: "blur(14px)" }} animate={{ opacity: 1, letterSpacing: ".06em", filter: "blur(0px)" }} transition={{ duration: 1.7, ease: [0.2, 0.7, 0.2, 1] }}>Catch the Potter</motion.p>
        <motion.div className="mx-auto mt-6 h-px w-64 bg-gradient-to-r from-transparent via-[#D9B566] to-transparent" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.5 }} />
        <p className="mt-4 text-[18px] italic text-[#D8C7A0]">{done ? "The gates are open" : LINES[line]}</p>
      </div>
    </motion.div>
  );
}
