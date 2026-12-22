import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BroomRider, Cup } from "../components/Broom";
import { Footer } from "../components/chrome";
import { Confetti } from "../components/Confetti";
import { Badge, Coin, HOUSE } from "../components/icons";
import { SiteHeader } from "../components/SiteHeader";
import { CountUp, Empty } from "../components/ui";
import { scoreboard, solves } from "../data/scoring";
import { useDB, useNow, useUser } from "../data/store";
import type { ScoreRow } from "../data/types";
import { publicCastle, teamWar, warOf, type HouseId } from "../data/war";
import { ago, clock, dateTime } from "../lib/format";

/** A team's score at a moment in the past. */
const scoreAt = (r: ScoreRow, t: number) => { let v = 0; for (const h of r.history) { if (Date.parse(h.at) > t) break; v = h.score; } return v; };
/** The next round number past the leader: where the cup stands. */
const goalFor = (top: number) => { const step = top < 400 ? 100 : top < 2000 ? 250 : top < 6000 ? 500 : 1000; return Math.max(step, Math.ceil((top * 1.04) / step) * step); };
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const pts = (n: number) => n.toLocaleString("en-IN");

/** Night over the valley, with house towers along the course. Drawn once; nothing here moves except the clouds. */
function Valley() {
  const hill = (seed: number, base: number, amp: number) => { let d = `M0 400V${base}`; for (let x = 0; x <= 1200; x += 30) d += `L${x} ${(base - Math.abs(Math.sin(x * 0.006 + seed) + Math.sin(x * 0.017 + seed * 2) * 0.45) * amp).toFixed(1)}`; return `${d}V400Z`; };
  const C = ["gryffindor", "slytherin", "ravenclaw", "hufflepuff"] as HouseId[];
  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1200 400" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="vsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#060a18" /><stop offset=".55" stopColor="#14203c" /><stop offset="1" stopColor="#3a3a52" /></linearGradient>
        </defs>
        <rect width="1200" height="400" fill="url(#vsky)" />
        {Array.from({ length: 90 }, (_, i) => <circle key={i} cx={(i * 197.3) % 1200} cy={(i * 71.7) % 230} r={i % 7 ? 0.7 : 1.4} fill="#fff" opacity={0.25 + (i % 5) * 0.13} />)}
        <path d={hill(1, 300, 46)} fill="#1b2742" /><path d={hill(4, 330, 38)} fill="#131c31" />
        <path d="M812 310v-52l5-14 5 14v18h9v-40l7-24 7 24v36h10v-64l8-34 8 34v58h12v-30l6-20 6 20v36h11v-20l5-14 5 14v52z" fill="#0d1424" />{[[838, 250], [863, 222], [863, 240], [889, 262], [905, 280], [817, 268]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="2.500" height="5" fill="#ffc36a" />)}
        <path d={hill(2.4, 366, 22)} fill="#0a101d" />
        {[70, 250, 430, 610, 790, 970, 1130].map((x, i) => { const h = HOUSE[C[i % 4]], y = 318 + (i % 2) * 12; return <g key={x}><path d={`M${x - 15} 400V${y}h30v82z`} fill={h.dark} />{[0, 1, 2, 3].map((k) => <path key={k} d={`M${x - 15} ${y + 8 + k * 20}h30v10h-30z`} fill={h.a} opacity=".8" />)}<path d={`M${x - 19} ${y}h38l-6-9h-26z`} fill="#0a0d16" /><path d={`M${x} ${y - 9}v-26l17 6-17 7`} stroke="#0a0d16" fill={h.a} /></g>; })}
      </svg>
      <div className="absolute left-[7%] top-[13%] h-20 w-20 rounded-full sm:h-28 sm:w-28" style={{ background: "radial-gradient(circle at 60% 40%, #fffbe8, #efe3bd 60%, #cdbf96)", boxShadow: "0 0 60px 22px rgb(190 205 245 / .28), 0 0 170px 70px rgb(140 165 230 / .16)" }} />
      <div className="drift absolute -left-1/4 top-[38%] h-40 w-[150%] opacity-40" style={{ background: "radial-gradient(28% 50% at 20% 50%, rgb(170 185 220 / .35), transparent), radial-gradient(22% 40% at 62% 60%, rgb(170 185 220 / .28), transparent)" }} />
    </div>
  );
}

function Race({ rows, at, replaying, selected, mine, onPick }: { rows: ScoreRow[]; at: number | null; replaying: boolean; selected: string | null; mine?: string | null; onPick: (id: string) => void }) {
  const db = useDB(), box = useRef<HTMLDivElement>(null), [w, setW] = useState(0);
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); return () => ro.disconnect(); }, []);
  const small = w < 720, lane = rows.length > 12 ? 50 : small ? 64 : 70, rider = small ? 66 : 104, tag = small ? 152 : 252, cup = small ? 26 : 130, pad = small ? 8 : 24;
  const goal = goalFor(Math.max(0, ...rows.map((r) => r.score)));
  const now = rows.map((r) => ({ r, s: at === null ? r.score : scoreAt(r, at) })), place = new Map([...now].sort((a, b) => b.s - a.s || a.r.rank - b.r.rank).map((x, i) => [x.r.teamId, i]));
  const track = Math.max(40, w - pad - cup - tag - rider), xOf = (s: number) => (Math.max(0, s) / goal) * track;
  const step = goal / (small ? 2 : 5), move = replaying ? "transform .16s linear" : "transform 1.5s cubic-bezier(.2,.7,.2,1)";
  return (
    <div ref={box} className="relative overflow-hidden rounded-[4px] border border-[rgb(var(--trim)/.55)]" style={{ height: rows.length * lane + 118 }}>
      <Valley />
      {/* lanterns marking the distance */}
      {w > 0 && Array.from({ length: small ? 2 : 5 }, (_, i) => { const v = Math.round(step * i), x = pad + tag + rider + xOf(v); return (
        <div key={i} className="absolute inset-y-0 w-px bg-gradient-to-b from-[#FFD58A]/50 via-[#FFD58A]/15 to-transparent" style={{ left: x }} aria-hidden="true"><span className="absolute left-0 top-2 -translate-x-1/2 text-[14px] font-bold tabular text-[#FFE2AE]">{pts(v)}</span></div>); })}
      {w > 0 && <div className="absolute inset-y-0" style={{ left: pad + tag + rider + track }} aria-hidden="true">
        <div className="absolute inset-y-0 left-0 w-[3px] bg-[#FFDF9A] shadow-[0_0_26px_8px_rgb(255_190_80/.55)]" />
        <span className="absolute top-2 -translate-x-[115%] whitespace-nowrap text-[14px] font-bold tabular text-[#FFE2AE] sm:left-3 sm:translate-x-0">{pts(goal)}</span>
        {!small && <div className="absolute left-3 top-1/2 -translate-y-[62%] drop-shadow-[0_0_26px_rgb(255_190_80/.75)]"><Cup size={104} /></div>}
      </div>}
      <ol>
        {w > 0 && now.map(({ r, s }) => {
          const h = HOUSE[teamWar(db, r.teamId).house], p = place.get(r.teamId)!, on = selected === r.teamId, me = mine === r.teamId;
          return (
            <li key={r.teamId} className="absolute left-0 top-9" style={{ transform: `translateY(${p * lane}px)`, transition: "transform .7s cubic-bezier(.3,.7,.2,1)", zIndex: on ? 5 : 1 }}>
              <button className="group flex items-center rounded-[4px] text-left" style={{ height: lane, width: tag + rider, transform: `translateX(${pad + xOf(s)}px)`, transition: move }} onClick={() => onPick(r.teamId)} aria-pressed={on}
                aria-label={`${nth(p + 1)}, ${r.teamName}, ${s} points${me ? ", your team" : ""}`}>
                {/* the pennant each rider tows */}
                <span className="relative flex h-[42px] shrink-0 items-center gap-1.5 pl-[18px] pr-2 sm:gap-2 sm:pl-5 sm:pr-2.5" style={{ width: tag, color: h.ink }}>
                  <span className="absolute inset-0 drop-shadow-[0_3px_6px_rgb(0_0_0/.6)]"><span className={`absolute inset-0 transition-[filter] ${on ? "brightness-125" : "group-hover:brightness-110"}`} style={{ background: `linear-gradient(90deg, ${h.dark}, ${h.a} 45%)`, clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%, 11px 50%)", ...(h.ink === "#1c140a" ? { background: `linear-gradient(90deg, #8a6209, #E3B23C 45%)` } : {}) }} /></span>
                  <span className="relative font-display text-[17px] font-bold tabular">{p + 1}</span>
                  <span className="relative line-clamp-2 min-w-0 flex-1 text-[14px] font-bold leading-[1.1] sm:line-clamp-1 sm:text-[17px]">{r.teamName}</span>
                  <span className="relative text-[15px] font-bold tabular sm:text-[19px]">{pts(s)}</span>
                  {(on || me) && <span className="absolute inset-x-3 -bottom-[3px] h-[3px] bg-[#FFDF9A]" />}
                </span>
                <span className="h-px w-2 shrink-0 bg-[#E9DDBF]/70" />
                <span className="relative shrink-0"><span className="hover-bob block" style={{ animationDelay: `${-(r.teamId.charCodeAt(r.teamId.length - 1) % 7) * 0.5}s` }}><BroomRider house={teamWar(db, r.teamId).house} width={rider - 8} /></span></span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Replays the event from the first point to now in a few seconds. */
function useReplay(start: number, end: number) {
  const [at, setAt] = useState<number | null>(null), [playing, setPlaying] = useState(false), raf = useRef(0);
  const stop = () => { cancelAnimationFrame(raf.current); setPlaying(false); };
  const play = () => {
    stop(); setPlaying(true); const t0 = performance.now(), dur = 14000; let last = 0;
    const go = (n: number) => { const k = (n - t0) / dur; if (k >= 1) { setAt(null); setPlaying(false); return; } if (n - last > 80) { last = n; setAt(start + (end - start) * Math.max(0, k)); } raf.current = requestAnimationFrame(go); };
    raf.current = requestAnimationFrame(go);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return { at, playing, play, stop, seek: (t: number) => { stop(); setAt(t >= end - 1000 ? null : t); } };
}

/** A short burst of confetti when the lead changes while you watch. */
function useNewLeader(rows: ScoreRow[]) {
  const leader = rows[0]?.score ? rows[0].teamId : null, prev = useRef(leader), [party, setParty] = useState(0);
  useEffect(() => { if (leader && prev.current && leader !== prev.current) setParty((p) => p + 1); prev.current = leader; }, [leader]);
  return party;
}

export default function Scoreboard() {
  const db = useDB(), user = useUser(), now = useNow(5000), isAdmin = user?.role === "admin";
  const freeze = db.settings.freezeAt && !isAdmin ? new Date(db.settings.freezeAt) : undefined, frozen = freeze && freeze < now ? freeze : undefined;
  const rows = scoreboard(db, { until: frozen }), hidden = !db.settings.scoreboardVisible && !isAdmin;
  const [picked, setPicked] = useState<string | null>(null), party = useNewLeader(rows);
  const first = Math.min(...rows.flatMap((r) => (r.history[0] ? [Date.parse(r.history[0].at)] : []))), end = frozen?.getTime() ?? Math.min(now.getTime(), db.settings.endsAt ? Date.parse(db.settings.endsAt) : Infinity);
  const start = Math.min(db.settings.startsAt ? Date.parse(db.settings.startsAt) : Infinity, first), started = Number.isFinite(first);
  const replay = useReplay(start, end);
  const name = new Map(db.teams.map((t) => [t.id, t.name]));

  // ---- what a commentator would point out
  const recent = Math.max(start, end - 30 * 60_000);
  const climb = rows.map((r) => ({ r, up: r.score - scoreAt(r, recent) })).sort((a, b) => b.up - a.up)[0];
  const duel = rows.slice(1).map((r, i) => ({ a: rows[i], b: r, gap: rows[i].score - r.score })).filter((d) => d.b.score > 0).sort((x, y) => x.gap - y.gap)[0];
  const mine = rows.find((r) => r.teamId === user?.teamId), ahead = mine && rows[mine.rank - 2];
  const talk: [string, string][] = !started ? [] : [
    ["Out in front", rows[1] ? (rows[0].score === rows[1].score ? `${rows[0].teamName} and ${rows[1].teamName} are level. ${rows[0].teamName} got there first.` : `${rows[0].teamName}, ${pts(rows[0].score - rows[1].score)} clear of ${rows[1].teamName}.`) : `${rows[0].teamName}.`],
    ...(mine ? [["Your team", ahead ? `${nth(mine.rank)}. ${mine.score === ahead.score ? `Level with ${ahead.teamName}; any point puts you past them.` : `${pts(ahead.score - mine.score + 1)} more to pass ${ahead.teamName}.`}` : "You're leading. Mind your shields."] as [string, string]] : []),
    ...(duel && !(duel.a === rows[0]) ? [["Closest duel", duel.gap ? `${duel.a.teamName} and ${duel.b.teamName}, ${pts(duel.gap)} apart.` : `${duel.a.teamName} and ${duel.b.teamName}, neck and neck.`] as [string, string]] : []),
    ...(climb && climb.up > 0 ? [["Flying fastest", `${climb.r.teamName}, up ${pts(climb.up)} in the last half hour.`] as [string, string]] : []),
  ];
  const cut = frozen?.getTime() ?? Infinity;
  const feed = useMemo(() => {
    const ch = new Map(db.challenges.map((c) => [c.id, c])), ty = new Map(db.types.map((t) => [t.id, t.name]));
    return [
      ...solves(db, frozen).map((s) => { const c = ch.get(s.challengeId); return { id: `s${s.teamId}${s.challengeId}`, at: s.at, team: s.teamId, text: ` solved ${c?.title ?? `a ${(c && ty.get(c.typeId)) ?? "hidden"} challenge`}`, n: c && !c.archivedAt ? c.points : 0 }; }),
      ...warOf(db).attacks.filter((a) => Date.parse(a.at) <= cut).map((a) => ({ id: a.id, at: a.at, team: a.to, text: a.outcome === "hit" ? ` was hit by ${a.spell} from ${name.get(a.from) ?? "a rival"}` : ` held off ${a.spell} from ${name.get(a.from) ?? "a rival"}`, n: a.outcome === "hit" ? -a.damage : 0 })),
    ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 9);
  }, [db, cut]); // eslint-disable-line react-hooks/exhaustive-deps
  const show = rows.find((r) => r.teamId === picked) ?? mine ?? rows[0];

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-8 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 px-2 sm:px-0">
          <div><h1 className="text-[clamp(32px,5vw,50px)] leading-none">The race for the cup</h1><p className="mt-2 text-[17px]">Every point carries your broom further. Lose a castle wall and you drop back.</p></div>
          {frozen && <p className="max-w-sm rounded-[3px] bg-brass-100 px-4 py-2 text-[15px] font-bold">Mist has covered the course since {dateTime(db.settings.freezeAt)}. The rest is revealed at the end.</p>}
        </div>
        {hidden ? <div className="mt-8"><Empty title="The race is hidden for now">The organisers will reveal it soon. Keep solving.</Empty></div>
          : !rows.length ? <div className="mt-8"><Empty title="No riders yet">Teams line up here once the organisers add them.</Empty></div> : (
          <>
            {party > 0 && <Confetti fire={party} />}
            {party > 0 && <motion.p key={party} role="status" initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="mt-5 rounded-[3px] bg-brass px-5 py-2.5 text-[17px] font-bold">{rows[0].teamName} takes the lead!</motion.p>}
            <div className="mt-6"><Race rows={rows} at={replay.at} replaying={replay.playing} selected={show?.teamId ?? null} mine={user?.teamId} onPick={setPicked} /></div>
            {started && (
              <div className="night mt-2 flex items-center gap-4 px-4 py-2.5">
                <button className="btn btn-brass btn-sm shrink-0" onClick={() => (replay.playing ? replay.stop() : replay.play())}>{replay.playing ? "Pause" : "Replay the race"}</button>
                <input type="range" className="min-w-0 flex-1 accent-[#E2B13C]" aria-label="Rewind the race" min={start} max={end} step={1000} value={replay.at ?? end} onChange={(e) => replay.seek(Number(e.target.value))} aria-valuetext={replay.at === null ? "Now" : clock(new Date(replay.at).toISOString())} />
                <span className="w-[74px] shrink-0 text-right text-[15px] font-bold tabular">{replay.at === null ? (frozen ? "Frozen" : "Now") : clock(new Date(replay.at).toISOString())}</span>
              </div>
            )}
            {!started && <p className="night mt-2 px-5 py-3 text-[17px]">Everyone is on the starting line. The first flag gets a team off the ground.</p>}

            {talk.length > 0 && <dl className="mt-8 grid gap-x-10 gap-y-5 px-2 sm:grid-cols-2 sm:px-0 lg:grid-flow-col lg:grid-cols-none lg:auto-cols-fr">{talk.map(([k, v]) => <div key={k}><dt className="font-display text-[17px] font-bold text-[#E8C67C]">{k}</dt><dd className="mt-0.5 text-[18px] leading-snug">{v}</dd></div>)}</dl>}

            <div className="mt-9 grid items-start gap-6 lg:grid-cols-[1fr_1.15fr]">
              {show && <RiderCard key={show.teamId} r={show} mine={show === mine} now={now.getTime()} />}
              <section className="panel px-6 py-5" aria-label="Commentary">
                <h2 className="text-[23px]">From the commentary box</h2>
                {!feed.length ? <p className="mt-2 text-[17px]">Quiet so far. Solves and spells are called out here.</p> : (
                  <ul className="mt-2 divide-y divide-fin-200 text-[17px]">{feed.map((f) => (
                    <li key={f.id} className="flex items-baseline gap-3 py-2"><span className="min-w-0 flex-1"><b>{name.get(f.team) ?? "A team"}</b>{f.text}</span>{f.n !== 0 && <b className={`tabular ${f.n > 0 ? "text-kelp-600" : "text-coral"}`}>{f.n > 0 ? "+" : "−"}{Math.abs(f.n)}</b>}<span className="shrink-0 whitespace-nowrap text-right text-[15px] tabular sm:w-[92px]">{ago(f.at, now)}</span></li>
                  ))}</ul>
                )}
                <Link to="/live" className="btn btn-line btn-sm mt-3">Watch the castles on the map</Link>
              </section>
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}

/** The chosen team up close: where its points come from and who earned them. */
function RiderCard({ r, mine, now }: { r: ScoreRow; mine: boolean; now: number }) {
  const db = useDB(), w = teamWar(db, r.teamId), h = HOUSE[w.house], best = Math.max(1, ...r.members.map((m) => m.points));
  return (
    <section className="panel overflow-hidden" aria-label={r.teamName}>
      <div className="flex items-center gap-3 px-5 py-4 sm:gap-4 sm:px-6 sm:py-5" style={{ background: `linear-gradient(100deg, ${h.dark}, ${h.a})`, color: h.ink === "#1c140a" ? "#FFF3D2" : h.ink }}>
        <Badge house={w.house} level={publicCastle(warOf(db).config, w, now).level} size={58} />
        <div className="min-w-0 flex-1"><h2 className="text-[20px] leading-tight sm:text-[25px]">{r.teamName}</h2><p className="text-[16px]">{nth(r.rank)} place, {h.name}{mine && ", your team"}</p></div>
        <span className="inline-flex items-center gap-1.5"><CountUp value={r.score} className="font-display text-[24px] font-bold sm:text-[32px]" /><Coin size={26} /></span>
      </div>
      <div className="px-6 pb-5 pt-4 text-[17px]">
        <p><b className="tabular">{pts(r.vault)}</b> in the vault, <b className="tabular">{pts(r.castle)}</b> in the castle. {r.solves} flag{r.solves === 1 ? "" : "s"} found{r.hintCost > 0 && `, ${r.hintCost} spent on hints`}.</p>
        <ul className="mt-3 space-y-2.5">{r.members.map((m) => (
          <li key={m.userId}><div className="flex justify-between gap-3"><span className="truncate">{m.name}</span><b className="tabular">{pts(m.points)}</b></div>
            <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-black/15"><motion.div className="h-full" style={{ background: h.a }} initial={{ width: 0 }} animate={{ width: `${(Math.max(0, m.points) / best) * 100}%` }} /></div></li>
        ))}</ul>
      </div>
    </section>
  );
}
