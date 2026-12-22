import { useEffect, useRef, type ReactNode } from "react";

/** The less common actions, one click away. Closes when you pick one, click elsewhere or press Escape. */
export function Menu({ label = "More", of, children }: { label?: string; /** What it acts on, for screen readers. */ of: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => { const d = ref.current; if (!d?.open) return; if (e instanceof KeyboardEvent ? e.key === "Escape" : !d.contains(e.target as Node)) d.open = false; };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, []);
  return (
    <details ref={ref} className="menu relative">
      <summary className="btn btn-line btn-sm cursor-pointer list-none" aria-label={`${label}: ${of}`}>{label}<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m2 4 4 4 4-4" /></svg></summary>
      <div className="absolute right-0 top-full z-30 mt-1 grid min-w-[190px] rounded-lg border border-[#A8956A] bg-[#FFFBF1] py-1.5 shadow-xl" onClick={() => { if (ref.current) ref.current.open = false; }}>{children}</div>
    </details>
  );
}
export const MenuItem = ({ onClick, danger, children }: { onClick: () => void; danger?: boolean; children: ReactNode }) => (
  <button type="button" onClick={onClick} className={`px-4 py-2 text-left text-[16px] hover:bg-[#EDE1C2] ${danger ? "text-[#8f2417]" : "text-[#22190c]"}`}>{children}</button>
);
