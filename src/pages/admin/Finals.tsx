import { useState } from "react";
import { Link } from "react-router-dom";
import { Empty, Modal, useRun } from "../../components/ui";
import { defaultFinals, finalStandings } from "../../data/scoring";
import { useBackend, useDB } from "../../data/store";
import { dateTime } from "../../lib/format";
import { PageHead } from "./Admin";

/** What players can see of the scores, from the live scoreboard to the final results. */
export default function Finals() {
  const be = useBackend(), db = useDB(), run = useRun();
  const [confirm, setConfirm] = useState(false);
  const f = db.finals ?? defaultFinals(), s = db.settings, live = finalStandings(db);
  const published = f.published && !!f.snapshot;
  const outOfDate = published && JSON.stringify(f.snapshot!.map((r) => [r.teamId, r.score])) !== JSON.stringify(live.map((r) => [r.teamId, r.score]));
  const Row = ({ title, on, state, children, action }: { title: string; on: boolean; state: string; children: React.ReactNode; action: React.ReactNode }) => (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4">
      <div className="min-w-[15rem] flex-1"><h2 className="text-[18px]">{title} <span className={`chip ml-1.5 align-middle ${on ? "bg-kelp-100 text-kelp-600" : "bg-aqua-200"}`}>{state}</span></h2><p className="mt-0.5 text-[15px]">{children}</p></div>
      <div className="flex flex-wrap gap-2">{action}</div>
    </li>
  );
  return (
    <div className="max-w-4xl">
      <PageHead title="Results" actions={<><Link className="btn btn-line" to="/scoreboard">Open the scoreboard</Link><Link className="btn btn-line" to="/results">{published ? "Open the results" : "Preview the results"}</Link></>}>You always see live scores. Choose here what players see.</PageHead>
      <ul className="panel divide-y divide-fin-200">
        <Row title="Scoreboard" on={s.scoreboardVisible} state={s.scoreboardVisible ? "Visible" : "Hidden"} action={<button className="btn btn-line" onClick={() => run(be.updateSettings({ scoreboardVisible: !s.scoreboardVisible }), s.scoreboardVisible ? "Scoreboard hidden from players" : "Players can see the scoreboard")}>{s.scoreboardVisible ? "Hide it" : "Show it"}</button>}>
          {s.scoreboardVisible ? "Players can watch the race." : "Players see a \"hidden for now\" message."}
        </Row>
        <Row title="Freeze" on={!!s.freezeAt} state={s.freezeAt ? "Frozen" : "Off"} action={s.freezeAt
          ? <button className="btn btn-line" onClick={() => run(be.updateSettings({ freezeAt: null }), "Scoreboard unfrozen")}>Unfreeze</button>
          : <button className="btn btn-line" onClick={() => run(be.updateSettings({ freezeAt: new Date().toISOString() }), "Scoreboard frozen for players")}>Freeze now</button>}>
          {s.freezeAt ? `Players see the scores as they were on ${dateTime(s.freezeAt)}.` : "Stops the scoreboard for players, so the ending stays a surprise."}
        </Row>
        <Row title="Final results" on={published} state={published ? "Published" : "Not published"} action={published ? <>
          <button className={`btn ${outOfDate ? "btn-kelp" : "btn-line"}`} disabled={!outOfDate} onClick={() => run(be.publishFinals(true), "Published results updated")}>{outOfDate ? "Update with new scores" : "Up to date"}</button>
          <button className="btn btn-line" onClick={() => run(be.publishFinals(false), "Results hidden from players")}>Take down</button>
        </> : <button className="btn btn-kelp" disabled={!db.teams.length} onClick={() => setConfirm(true)}>Publish the results</button>}>
          {published ? <>Showing the standings from {dateTime(f.publishedAt)}. {outOfDate && <b>Scores have changed since then.</b>}</> : "Announces the winner to everyone, with a podium and a drum roll."}
        </Row>
      </ul>

      <h2 className="mb-3 mt-8 text-[20px]">Standings right now</h2>
      {!live.length ? <Empty title="No teams yet">Teams appear here once they're added.</Empty> : (
        <div className="panel overflow-x-auto px-5 py-3"><table className="w-full text-[16px]">
          <thead><tr className="text-left text-[14px]"><th className="py-2 pr-3">Place</th><th className="pr-3">Team</th><th className="pr-3 text-right">Vault</th><th className="pr-3 text-right">Castle</th><th className="text-right">Score</th></tr></thead>
          <tbody>{live.map((r) => <tr key={r.teamId} className="border-t border-fin-200"><td className="py-2 pr-3 tabular">{r.rank}</td><td className="pr-3 font-bold">{r.teamName}</td><td className="pr-3 text-right tabular">{r.vault}</td><td className="pr-3 text-right tabular">{r.castle}</td><td className="text-right font-bold tabular">{r.score}</td></tr>)}</tbody>
        </table></div>
      )}
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Publish the final results?">
        <p className="text-[16px]">Everyone gets a notification and can open the Results page. You can take it down again, or update it if scores change.</p>
        <ol className="mt-3 space-y-1 text-[16px]">{live.slice(0, 3).map((r) => <li key={r.teamId}><b>{["1st", "2nd", "3rd"][r.rank - 1]}</b> {r.teamName}, {r.score} points</li>)}</ol>
        <div className="mt-5 flex justify-end gap-2"><button className="btn btn-line" onClick={() => setConfirm(false)}>Not yet</button>
          <button className="btn btn-kelp" onClick={async () => { setConfirm(false); await run(be.publishFinals(true), "Results published. Teams have been notified."); }}>Publish</button></div>
      </Modal>
    </div>
  );
}
