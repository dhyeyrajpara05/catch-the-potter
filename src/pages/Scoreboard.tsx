import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { SiteHeader } from "../components/SiteHeader";
import { Footer } from "../components/chrome";
import { Confetti } from "../components/Confetti";
import { Badge, Coin } from "../components/icons";
import { publicCastle, teamWar, warOf } from "../data/war";
import { CountUp, Empty, TypeChip } from "../components/ui";
import { scoreboard, solves } from "../data/scoring";
import { useDB, useNow, useUser } from "../data/store";
import type { ScoreRow } from "../data/types";
import { ago, clock, dateTime } from "../lib/format";

function Chart({ rows, start, end, colourOf }: { rows: ScoreRow[]; start: number; end: number; colourOf: (id: string) => string }) {
  const top = rows.slice(0, 5).filter((r) => r.score > 0);
  if (!top.length) return null;
  const W = 760, H = 230, P = { l: 44, r: 16, t: 12, b: 26 };
  const max = Math.max(...top.map((r) => r.score)) * 1.1;
  const clampY = (v: number) => Math.max(0, v);
  const x = (t: number) => P.l + ((t - start) / Math.max(1, end - start)) * (W - P.l - P.r);
  const y = (v: number) => H - P.b - (v / max) * (H - P.t - P.b);
  const ticks = [0, .25, .5, .75, 1].map((k) => Math.round(max * k / 50) * 50);
  return (
    <figure className="panel p-5">
      <figcaption className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
        {top.map((r, i) => <span key={r.teamId} className="inline-flex items-center gap-1.5"><i className="h-2 w-4 rounded-full" style={{ background: colourOf(r.teamId) }} />{r.teamName}</span>)}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Score over time for the top teams">
        {ticks.map((v) => (
          <g key={v}><line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke="#a58c5c" strokeDasharray="3 4" />
            <text x={P.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#4a3518">{v}</text></g>
        ))}
        <text x={P.l} y={H - 6} fontSize="11" fill="#4a3518">{clock(new Date(start).toISOString())}</text>
        <text x={W - P.r} y={H - 6} fontSize="11" fill="#4a3518" textAnchor="end">{clock(new Date(end).toISOString())}</text>
        {top.map((r, i) => {
          let d = `M${x(start)},${y(0)}`;
          let prev = 0;
          for (const h of r.history) { const t = Date.parse(h.at); d += ` H${x(t)} V${y(clampY(h.score))}`; prev = clampY(h.score); }
          d += ` H${x(end)}`;
          return (
            <g key={r.teamId}>
              <motion.path d={d} fill="none" stroke={colourOf(r.teamId)} strokeWidth={i === 0 ? 3 : 2.2} strokeLinejoin="round"
                {...({ initial: { pathLength: 0 }, animate: { pathLength: 1 } } as object)} transition={{ duration: 1.1, delay: i * .08 }} />
              <circle cx={x(end)} cy={y(prev)} r="4" fill={colourOf(r.teamId)} />
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

const LINE = ["#9C1C1C", "#1B6B43", "#1E4AA8", "#A86F00", "#6A2C91", "#0B6F80", "#A8326F", "#3F3A33"];

/** Tall glasses filled with house gems: the higher the score, the fuller the glass. */
function Skyline({ rows, myTeam }: { rows: ScoreRow[]; myTeam?: string | null }) {
  const db = useDB();
  const max = Math.max(1, ...rows.map((r) => r.score));
  const GEM = { gryffindor: ["#ff5a4a", "#b3121b", "#4d0308"], slytherin: ["#5dffa8", "#0f8a4f", "#02331b"], ravenclaw: ["#7db4ff", "#1f4fc4", "#071a55"], hufflepuff: ["#ffe07a", "#d29312", "#5a3a02"] };
  return (
    <figure className="night overflow-x-auto">
      <figcaption className="sr-only">Glasses filled with gems show each team's score</figcaption>
      <ol className="mx-auto flex w-max items-end gap-4 px-6 pb-5 pt-7 sm:gap-7">
        {rows.map((r) => { const g = GEM[teamWar(db, r.teamId).house], h = 14 + Math.max(0, r.score / max) * 196; return (
          <li key={r.teamId} className="flex w-[84px] flex-col items-center">
            <span className="mb-2 font-display text-[20px] font-bold leading-none text-[#F6E0AC]">{r.score}</span>
            <div className="h-3 w-[58px] rounded-t-[4px] bg-gradient-to-r from-[#5b3f14] via-[#e8c67c] to-[#5b3f14]" />
            <div className="relative h-[222px] w-[44px] overflow-hidden border-x border-white/30 bg-gradient-to-r from-white/15 via-white/[.03] to-white/10">
              <motion.div className="absolute inset-x-0 bottom-0" initial={{ height: 0 }} animate={{ height: h }} transition={{ duration: 1.5, ease: [0.2, 0.7, 0.2, 1] }}
                style={{ backgroundColor: g[2], backgroundImage: `radial-gradient(circle at 38% 32%, #fff 0 5%, ${g[0]} 16%, ${g[1]} 46%, ${g[2]} 72%, transparent 74%), radial-gradient(circle at 38% 32%, #fff 0 5%, ${g[0]} 16%, ${g[1]} 46%, ${g[2]} 72%, transparent 74%)`, backgroundSize: "15px 14px", backgroundPosition: "0 0, 7.5px 7px", boxShadow: `0 0 26px ${g[1]}` }} />
              <span className="absolute inset-y-0 left-[7px] w-[5px] bg-gradient-to-b from-white/50 via-white/10 to-white/30 blur-[1px]" />
            </div>
            <div className="h-4 w-[64px] rounded-b-[4px] bg-gradient-to-r from-[#5b3f14] via-[#e8c67c] to-[#5b3f14]" />
            <span className={`mt-2.5 min-h-[34px] text-center text-[14.5px] leading-[1.15] ${r.teamId === myTeam ? "font-bold text-[#F0D08A]" : ""}`}>{r.teamName}</span>
          </li>); })}
      </ol>
    </figure>
  );
}

const RANK_KEY = "ctp:ranks";

/** Remembers each team's rank from the last visit, so the board can show who moved. */
function useRankMoves(rows: ScoreRow[]) {
  const [before] = useState<Record<string, number>>(() => { try { return JSON.parse(sessionStorage.getItem(RANK_KEY) ?? "{}"); } catch { return {}; } });
  const prevLeader = useRef<string | null>(rows[0]?.score ? rows[0].teamId : null);
  const [party, setParty] = useState(0);
  const leader = rows[0]?.score ? rows[0].teamId : null;
  useEffect(() => {
    try { sessionStorage.setItem(RANK_KEY, JSON.stringify(Object.fromEntries(rows.map((r) => [r.teamId, r.rank])))); } catch { /* ignore */ }
    if (leader && prevLeader.current && leader !== prevLeader.current) setParty((p) => p + 1);
    prevLeader.current = leader;
  }, [rows, leader]);
  return { move: (r: ScoreRow) => (before[r.teamId] ? before[r.teamId] - r.rank : 0), party };
}

export default function Scoreboard() {
  const db = useDB();
  const user = useUser();
  const now = useNow(5000);
  const [open, setOpen] = useState<string | null>(null);
  const isAdmin = user?.role === "admin";
  const frozen = db.settings.freezeAt && !isAdmin ? new Date(db.settings.freezeAt) : undefined;
  const rows = scoreboard(db, { until: frozen && frozen < now ? frozen : undefined });
  const hidden = !db.settings.scoreboardVisible && !isAdmin;
  const firstSolve = db.submissions.filter((s) => s.correct).map((s) => Date.parse(s.at)).sort((a, b) => a - b)[0];
  const start = db.settings.startsAt ? Date.parse(db.settings.startsAt) : firstSolve ?? now.getTime() - 3600_000;
  const end = Math.min(now.getTime(), frozen ? frozen.getTime() : Infinity);
  const colourOf = (id: string) => LINE[Math.max(0, db.teams.findIndex((t) => t.id === id)) % LINE.length];
  const { move, party } = useRankMoves(rows);
  const recentSolves = solves(db, frozen && frozen < now ? frozen : undefined)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 15);
  const teamNames = new Map(db.teams.map((t) => [t.id, t.name]));
  const challengesById = new Map(db.challenges.map((c) => [c.id, c]));
  const typesById = new Map(db.types.map((t) => [t.id, t]));

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[34px] font-bold">House points</h1>
            <p className="mt-1 max-w-xl text-[15px] text-deep/80">Every team stands alone; houses don't add up. A score is the vault plus what the castle is worth. On equal scores, whoever got there first ranks higher.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {frozen && frozen < now && <p className="rounded-full bg-brass-100 px-4 py-1.5 text-[13px] font-semibold text-brass-600">Frozen at {dateTime(db.settings.freezeAt)}. Final standings at the reveal.</p>}
            <Link to="/live" className="btn btn-line btn-sm">Live display</Link>
          </div>
        </div>

        {hidden ? (
          <div className="mt-10"><Empty title="The scoreboard is hidden for now">The organisers will reveal it soon. Keep solving.</Empty></div>
        ) : rows.length === 0 ? (
          <div className="mt-10"><Empty title="No teams yet">Teams appear here once the organisers add them.</Empty></div>
        ) : (
          <>
            {party > 0 && <Confetti fire={party} />}
            {party > 0 && (
              <motion.p key={`lead-${party}`} initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} role="status"
                className="mt-6 rounded-[3px] bg-brass px-5 py-3 text-[15px] font-semibold text-deep">New leader: {rows[0].teamName} takes the lead.</motion.p>
            )}
            <div className="mt-8"><Skyline rows={rows} myTeam={user?.teamId} /></div>
            <div className="mt-6"><Chart rows={rows} start={start} end={end} colourOf={colourOf} /></div>
            <LayoutGroup>
              <ol className="mt-6 space-y-2">
                {rows.map((r) => {
                  const mine = user?.teamId === r.teamId;
                  const expanded = open === r.teamId;
                  return (
                    <motion.li layout key={r.teamId} transition={{ type: "spring", stiffness: 380, damping: 34 }}
                      className={`panel overflow-hidden ${mine ? "outline outline-2 outline-[#F0D08A]" : ""}`}>
                      <button className="flex w-full items-center gap-4 px-4 py-3.5 text-left sm:px-5" onClick={() => setOpen(expanded ? null : r.teamId)} aria-expanded={expanded}>
                        <span className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-[15px] font-bold ${r.rank === 1 && r.score > 0 ? "bg-brass text-deep" : "bg-aqua-200 text-deep/80"}`}>
                          {r.rank}
                          {r.rank === 1 && r.score > 0 && <span className="absolute -top-3 text-[15px]" aria-label="leader">👑</span>}
                        </span>
                        <span className="w-9 shrink-0 text-center text-[13.5px] font-bold tabular">
                          {move(r) > 0 ? <motion.span initial={{ y: 6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-kelp-600" title={`Up ${move(r)} since you last looked`}>▲{move(r)}</motion.span>
                            : move(r) < 0 ? <motion.span initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-coral" title={`Down ${-move(r)} since you last looked`}>▼{-move(r)}</motion.span>
                            : null}
                        </span>
                        <Badge house={teamWar(db, r.teamId).house} level={publicCastle(warOf(db).config, teamWar(db, r.teamId), now.getTime()).level} size={38} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[16px] font-semibold">{r.teamName}{mine && <span className="ml-2 text-[13px] font-semibold text-kelp-600">your team</span>}</span>
                          <span className="text-[13px] text-deep/80">{r.solves} solved{r.lastSolveAt && `, last at ${clock(r.lastSolveAt)}`}{r.hintCost > 0 && <span className="text-coral">, −{r.hintCost} on hints</span>}</span>
                        </span>
                        <span className="text-right">
                          <span className="inline-flex items-center gap-1.5"><CountUp value={r.score} className="font-display text-[26px]" /><Coin size={24} /></span>
                        </span>
                        <svg className={`shrink-0 text-fin transition-transform ${expanded ? "rotate-180" : ""}`} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
                      </button>
                      <AnimatePresence initial={false}>
                        {expanded && (
                          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
                            <ul className="space-y-2 border-t border-fin-200/60 px-5 py-4">
                              {r.members.map((m) => (
                                <li key={m.userId} className="grid grid-cols-[9rem_1fr_4.5rem] items-center gap-3 text-[14px] sm:grid-cols-[12rem_1fr_5rem]">
                                  <span className="truncate">{m.name}</span>
                                  <span className="h-2 overflow-hidden rounded-full bg-aqua-200">
                                    <motion.span className="block h-full rounded-full bg-kelp" initial={{ width: 0 }} animate={{ width: `${r.score + r.hintCost ? (m.points / (r.score + r.hintCost)) * 100 : 0}%` }} />
                                  </span>
                                  <span className="tabular text-right font-semibold">{m.points}</span>
                                </li>
                              ))}
                              {r.hintCost > 0 && <li className="text-[13px] text-coral">Hints opened: −{r.hintCost} points from the team total</li>}
                            </ul>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.li>
                  );
                })}
              </ol>
            </LayoutGroup>
            <section className="panel mt-8 p-5" aria-label="Live solve feed">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[16px] font-semibold">Live solve feed</h2>
                <span className="text-[13.5px] text-deep/80">Updates every few seconds</span>
              </div>
              {recentSolves.length === 0 ? (
                <p className="text-[14px] text-deep/80">No challenges solved yet.</p>
              ) : (
                <ul className="divide-y divide-fin-200/60">
                  <AnimatePresence initial={false}>
                    {recentSolves.map((s) => {
                      const ch = challengesById.get(s.challengeId);
                      const ty = ch ? typesById.get(ch.typeId) : undefined;
                      const mine = user?.teamId === s.teamId;
                      return (
                        <motion.li key={`${s.teamId}:${s.challengeId}:${s.at}`} layout
                          initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 1.1 }}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[14px]">
                          <span className="flex min-w-0 flex-wrap items-center gap-2">
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-kelp" aria-hidden="true" />
                            <b className={mine ? "text-kelp-600" : "text-deep"}>{teamNames.get(s.teamId) ?? "Team"}</b>
                            <span className="text-deep/80">solved</span>
                            <b>{ch?.title ? ch.title : `a ${ty?.name ?? "CTF"} challenge`}</b>
                            {ty && <TypeChip type={ty} />}
                            {ch && <span className="tabular text-[13px] font-semibold text-brass-600">+{ch.points} pts</span>}
                          </span>
                          <span className="shrink-0 text-[13.5px] text-deep/80 tabular">{ago(s.at, now)}</span>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
              )}
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
