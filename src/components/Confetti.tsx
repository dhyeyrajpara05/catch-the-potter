import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { Coin } from "./icons";

/** A shower of Galleons and house-coloured streamers each time `fire` goes up. */
export function Confetti({ fire }: { fire: number }) {
  const [n, setN] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => { if (!fire || reduce) return; setN(fire); const t = setTimeout(() => setN(0), 4000); return () => clearTimeout(t); }, [fire, reduce]);
  return (
    <AnimatePresence>
      {n > 0 && (
        <motion.div key={n} exit={{ opacity: 0 }} className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" aria-hidden="true">
          {Array.from({ length: 44 }, (_, i) => (
            <motion.span key={i} className="absolute block" style={{ left: `${(i * 37) % 100}%`, top: -40 }} animate={{ y: "115vh", rotate: 400 + i * 20 }} transition={{ duration: 2 + (i % 5) * 0.3, delay: (i % 9) * 0.1, ease: "easeIn" }}>
              {i % 3 === 0 ? <Coin size={26} /> : <span className="block h-1.5 w-1.5 rounded-full shadow-[0_0_9px_3px_#ffb84a]" style={{ background: ["#FFE2A0", "#D9A441", "#FFF6DA", "#B8781E"][i % 4] }} />}
            </motion.span>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
