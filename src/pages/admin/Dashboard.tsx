import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useEventClock } from "../../components/chrome";
import { useRun } from "../../components/ui";
import { releaseStatus, scoreboard } from "../../data/scoring";
import { useBackend, useDB, useNow } from "../../data/store";
import { PHASE_NAME, warOf, warPhase, type WarMode } from "../../data/war";
import { ago, clock } from "../../lib/format";
import { mmss } from "../../war/util";
import Stats from "./Stats";

const hms = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)), p = (n: number) => String(n).padStart(2, "0"); return `${Math.floor(s / 3600)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };
/** Everything an organiser needs while the event runs: the clock, the war, a message box and what's happening. */
export default function Dashboard() {
  const be = useBackend(), db = useDB(), run = useRun(), t = useEventClock(), now = useNow(1000);
  const [title, setTitle] = useState(""), [body, setBody] = useState(""), [more, setMore] = useState(false);
  const war = warOf(db), { phase, until } = warPhase(db, now.getTime());
  const mode = (m: WarMode, msg: string) => run(be.setWarMode(m), msg);
  const inPlay = db.challenges.filter((c) => !c.archivedAt && !c.hidden);
  const live = inPlay.filter((c) => releaseStatus(c, now) === "live"), next = inPlay.filter((c) => releaseStatus(c, now) === "scheduled").sort((a, b) => Date.parse(a.releaseAt!) - Date.parse(b.releaseAt!))[0];
  const rows = scoreboard(db), players = db.users.filter((u) => u.role === "player").length;
  const recent = [...db.submissions].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 8);
  const teamName = (id: string) => db.teams.find((x) => x.id === id)?.name ?? "Removed team", chName = (id: string) => db.challenges.find((c) => c.id === id)?.title ?? "Deleted challenge";
  const quiet = t.status === "live" ? db.teams.filter((x) => !db.submissions.some((s) => s.teamId === x.id && now.getTime() - Date.parse(s.at) < 30 * 60_000)) : [];
  const alerts = db.adminAlerts ?? [];

  const todo: ReactNode[] = [];
  if (alerts.length) todo.push(<><b>{alerts.length} login alert{alerts.length === 1 ? "" : "s"}.</b> {alerts[0].message} <Link className="lnk" to="/admin/notifications">See all</Link></>);
  if (!db.teams.length) todo.push(<>No teams yet. <Link className="lnk" to="/admin/teams">Add teams</Link></>);
  if (!live.length && !next) todo.push(<>No challenges are live or scheduled. <Link className="lnk" to="/admin/post">Add challenges</Link></>);
  if (t.status === "live" && next) todo.push(<><b>{next.title}</b> opens by itself at {clock(next.releaseAt)}.</>);
  if (quiet.length && quiet.length < db.teams.length) todo.push(<>{quiet.length === 1 ? <><b>{quiet[0].name}</b> hasn't</> : <><b>{quiet.length} teams</b> haven't</>} tried a flag in 30 minutes{quiet.length > 1 && quiet.length <= 4 && `: ${quiet.map((q) => q.name).join(", ")}`}.</>);
  if (t.status === "ended" && !db.finals?.published) todo.push(<>The event is over. <Link className="lnk" to="/admin/finals">Publish the results</Link></>);

  const state = { "not-started": "Not started", live: t.unlimited ? "Live, no time limit" : `${hms(Date.parse(db.settings.endsAt!) - now.getTime())} left`, ended: "Event over" }[t.status];
  return (
    <div className="space-y-6">
      <h1 className="sr-only">Home</h1>
      <section className="panel grid divide-y divide-fin-200 lg:grid-cols-2 lg:divide-x lg:divide-y-0" aria-label="Controls">
        <div className="p-6">
          <h2 className="text-[16px]">Event clock</h2>
          <p className="mt-1 text-[38px] font-bold leading-tight tabular">{state}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {t.status === "not-started" && <button className="btn btn-kelp" onClick={() => { if (confirm(`Start the ${t.name} now? Flags open immediately.${t.unlimited ? " There's no time limit: the event runs until you end it." : ""}`)) void run(() => be.startTimer(), "The clock is running"); }}>Start the event</button>}
            {t.status === "live" && !t.unlimited && <button className="btn btn-line" onClick={() => run(() => be.extendTimer(10), "Added 10 minutes")}>Add 10 minutes</button>}
            {t.status === "live" && <button className="btn btn-line" onClick={() => { if (confirm("End the event now? Submissions close immediately.")) void run(() => be.endEventNow(), "Event ended"); }}>End the event</button>}
            {t.status !== "not-started" && <button className="btn btn-line" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Less" : "More"}</button>}
          </div>
          {more && t.status !== "not-started" && <div className="mt-3 flex flex-wrap gap-2 border-t border-fin-200 pt-3">
            {t.status === "live" && !t.unlimited && <button className="btn btn-line btn-sm" onClick={() => { if (confirm("Remove the time limit? The event keeps running until you end it.")) void run(() => be.updateSettings({ endsAt: null, durationMinutes: 0 }), "Time limit removed"); }}>Remove the time limit</button>}
            <button className="btn btn-danger btn-sm" onClick={() => { if (confirm("Reset the clock? The event goes back to not started.")) void run(() => be.resetTimer(), "Clock reset"); }}>Reset the clock</button>
          </div>}
        </div>
        <div className="p-6">
          <h2 className="text-[16px]">Castle war</h2>
          <p className="mt-1 text-[38px] font-bold leading-tight">{PHASE_NAME[phase]}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {war.mode === "frozen" ? <button className="btn btn-kelp" onClick={() => mode("auto", "War resumed")}>Resume the war</button> : <button className="btn btn-line" onClick={() => mode("frozen", "War paused. Nobody can attack.")}>Pause the war</button>}
            {war.mode === "battle" ? <button className="btn btn-line" onClick={() => mode("auto", "Back on the event clock")}>Back to automatic</button> : <button className="btn btn-line" onClick={() => { if (confirm("Start the final battle now? Spells hit harder until you switch back.")) mode("battle", "The final battle has begun"); }}>Start the final battle</button>}
          </div>
          <p className="mt-3 text-[15px]">{war.mode === "auto" ? (until ? `Next phase in ${mmss(until - now.getTime())}.` : "Follows the event clock.") : "Set by hand."}</p>
        </div>
      </section>

      {todo.length > 0 && (
        <section className="rounded-lg border border-[#8a6a2a] bg-[#2a2417] px-6 py-4 text-[17px] text-[#F1E6CB]" aria-label="Needs a look">
          <ul className="space-y-1.5">{todo.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </section>
      )}

      <ul className="grid gap-3 sm:grid-cols-3">
        {([["teams", db.teams.length, "teams", `${players} players`, "/admin/teams"], ["live", live.length, "challenges live", `${inPlay.length - live.length} waiting`, "/admin/library"], ["solves", rows.reduce((n, r) => n + r.solves, 0), "flags found", `${db.submissions.filter((s) => !s.correct).length} wrong tries`, "/admin/submissions"]] as const).map(([k, n, what, sub, to]) => (
          <li key={k}><Link to={to} className="block rounded-lg border border-[#2b2f3a] bg-white/[.03] px-6 py-4 text-[#EDE6D6] hover:border-[#8a6a2a]"><span className="text-[30px] font-bold tabular">{n}</span> <span className="text-[17px]">{what}</span><span className="block text-[15px] text-[#B9B4A8]">{sub}</span></Link></li>
        ))}
      </ul>

      <div className="grid items-start gap-6 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-6">
          <form className="panel space-y-3 p-6" onSubmit={(e) => { e.preventDefault(); void run(be.postNotification(title, body, "info"), "The owl is on its way").then((ok) => { if (ok) { setTitle(""); setBody(""); } }); }}>
            <h2 className="text-[20px]">Send news to every team</h2>
            <input className="field" aria-label="Headline" placeholder="Headline" value={title} onChange={(e) => setTitle(e.target.value)} />
            {title && <textarea className="field h-20" aria-label="Details" placeholder="Details (optional)" value={body} onChange={(e) => setBody(e.target.value)} />}
            <button className="btn btn-kelp" disabled={!title.trim()}>Send by owl</button>
          </form>
          <section className="panel p-6">
            <div className="flex items-baseline justify-between gap-3"><h2 className="text-[20px]">Just now</h2><Link className="lnk text-[15px]" to="/admin/submissions">Every flag</Link></div>
            {!recent.length ? <p className="mt-2 text-[16px]">Nothing yet. Flags show up here as teams submit them.</p> : (
              <ul className="mt-2 divide-y divide-fin-200 text-[16px]">{recent.map((x) => (
                <li key={x.id} className="flex items-baseline justify-between gap-4 py-2"><span className="min-w-0"><b>{teamName(x.teamId)}</b> {x.correct ? <span className="text-kelp-600">solved</span> : <span className="text-coral">missed</span>} {chName(x.challengeId)}</span><span className="shrink-0 text-[15px] tabular">{ago(x.at, now)}</span></li>
              ))}</ul>
            )}
          </section>
        </div>
        <section className="panel p-6">
          <div className="flex items-baseline justify-between gap-3"><h2 className="text-[20px]">Standings</h2><Link className="lnk text-[15px]" to="/scoreboard">Watch the race</Link></div>
          <ol className="mt-2 divide-y divide-fin-200 text-[16px]">{rows.map((r) => <li key={r.teamId} className="flex items-baseline gap-3 py-2"><span className="w-6 tabular">{r.rank}</span><span className="min-w-0 flex-1 truncate font-bold">{r.teamName}</span><span className="font-bold tabular">{r.score}</span></li>)}</ol>
        </section>
      </div>

      <Charts />
    </div>
  );
}

function Charts() {
  const [open, setOpen] = useState(false);
  return <section><button className="btn btn-ghost-light" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide the charts" : "Show charts and challenge details"}</button>{open && <div className="mt-5"><Stats /></div>}</section>;
}
