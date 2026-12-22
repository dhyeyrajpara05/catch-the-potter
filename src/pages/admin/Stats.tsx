import { motion } from "framer-motion";
import { releaseStatus, solves } from "../../data/scoring";
import { useDB, useNow } from "../../data/store";
import { clock } from "../../lib/format";

function SolvesChart() {
  const db = useDB();
  const now = useNow(10000);
  const s = solves(db);
  const start = db.settings.startsAt ? Date.parse(db.settings.startsAt) : s[0] ? Date.parse(s[0].at) : now.getTime() - 3600_000;
  const end = Math.max(start + 60_000, Math.min(now.getTime(), db.settings.endsAt ? Date.parse(db.settings.endsAt) : Infinity));
  const buckets = 18;
  const counts = Array(buckets).fill(0);
  for (const x of s) {
    const t = Date.parse(x.at);
    if (t < start || t > end) continue;
    counts[Math.min(buckets - 1, Math.floor(((t - start) / (end - start)) * buckets))]++;
  }
  const max = Math.max(1, ...counts);
  return (
    <div>
      <div className="flex h-36 items-end gap-1.5" role="img" aria-label="Solves over time">
        {counts.map((c, i) => (
          <motion.div key={i} className="flex-1 rounded-t-md bg-kelp" initial={{ height: 0 }} animate={{ height: `${(c / max) * 100}%` }} transition={{ delay: i * .02 }}
            title={`${c} solve${c === 1 ? "" : "s"}`} style={{ minHeight: c ? 4 : 2, opacity: c ? 1 : .2 }} />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[13px] text-deep/80"><span>{clock(new Date(start).toISOString())}</span><span>{clock(new Date(end).toISOString())}</span></div>
    </div>
  );
}

/** The detailed numbers. Tucked away on the home page until someone asks for them. */
export default function Stats() {
  const db = useDB();
  const now = useNow(1000);
  const s = solves(db);
  const live = db.challenges.filter((c) => !c.hidden && releaseStatus(c, now) === "live");
  const byType = db.types.map((ty) => ({ ty, n: s.filter((x) => db.challenges.find((c) => c.id === x.challengeId)?.typeId === ty.id).length }));
  const maxType = Math.max(1, ...byType.map((x) => x.n));
  const ptsByChallenge = new Map(db.challenges.filter((c) => !c.archivedAt).map((c) => [c.id, c.points]));
  const participantMap = new Map<string, { userId: string; name: string; teamName: string; solves: number; points: number; lastAt: number }>();
  for (const x of s) {
    const u = db.users.find((y) => y.id === x.userId);
    const t = db.teams.find((y) => y.id === x.teamId);
    const cur = participantMap.get(x.userId) ?? {
      userId: x.userId,
      name: u?.displayName ?? "Unknown",
      teamName: t?.name ?? "Unknown team",
      solves: 0,
      points: 0,
      lastAt: 0,
    };
    cur.solves += 1;
    cur.points += ptsByChallenge.get(x.challengeId) ?? 0;
    cur.lastAt = Math.max(cur.lastAt, Date.parse(x.at));
    participantMap.set(x.userId, cur);
  }
  const topParticipants = [...participantMap.values()]
    .sort((a, b) => b.solves - a.solves || b.points - a.points || a.lastAt - b.lastAt);
  const team = (id: string) => db.teams.find((x) => x.id === id)?.name ?? "Unknown team";

  return (
    <div className="space-y-5">
      <div className="grid gap-6 xl:grid-cols-3">
        <section className="panel p-5 xl:col-span-2">
          <h2 className="mb-4 text-[16px] font-semibold">Solves over time</h2>
          <SolvesChart />
        </section>
        <section className="panel p-5">
          <h2 className="mb-4 text-[16px] font-semibold">Solves by type</h2>
          <ul className="space-y-3">
            {byType.map(({ ty, n }) => (
              <li key={ty.id} className="text-[14px]">
                <div className="mb-1 flex justify-between"><span>{ty.name}</span><span className="tabular font-semibold">{n}</span></div>
                <div className="h-2.5 overflow-hidden rounded-full bg-aqua-200"><motion.div className="h-full rounded-full" style={{ background: ty.colour }} initial={{ width: 0 }} animate={{ width: `${(n / maxType) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>
      </div>

          <section className="panel p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[16px] font-semibold">Top participants</h2>
              <span className="text-[13.5px] text-deep/80">By challenges solved</span>
            </div>
            {topParticipants.length === 0 ? <p className="text-[14px] text-deep/80">No solves recorded yet.</p> : (
              <ol className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {topParticipants.map((p, i) => (
                  <li key={p.userId} className="grid grid-cols-[1.75rem_1fr_auto] items-center gap-2 text-[14px]">
                    <span className={`grid h-6 w-6 place-items-center rounded-full font-display text-[13px] font-bold ${i === 0 ? "bg-brass text-deep" : "bg-aqua-200 text-deep/80"}`}>{i + 1}</span>
                    <span className="min-w-0 truncate font-medium">{p.name} <span className="font-normal text-deep/80">({p.teamName})</span></span>
                    <span className="tabular text-right font-semibold text-kelp-600">{p.solves} solved <span className="text-[13px] font-normal text-deep/80">· {p.points} pts</span></span>
                  </li>
                ))}
              </ol>
            )}
          </section>
      <section className="panel overflow-x-auto p-5">
        <h2 className="mb-3 text-[16px] font-semibold">Challenge health</h2>
        <table className="w-full min-w-[640px] text-[14px]">
          <thead><tr className="border-b border-fin-200 text-left text-[13.5px] text-deep/80"><th className="py-2 font-medium">Challenge</th><th className="font-medium">Points</th><th className="font-medium">Solved by</th><th className="font-medium">Attempts</th><th className="font-medium">First solve</th></tr></thead>
          <tbody>
            {live.sort((a, b) => a.points - b.points).map((c) => {
              const n = s.filter((x) => x.challengeId === c.id).length;
              const first = s.find((x) => x.challengeId === c.id);
              return (
                <tr key={c.id} className="border-b border-fin-200/50 last:border-0">
                  <td className="py-2.5 font-medium">{c.title}</td>
                  <td className="tabular">{c.points}</td>
                  <td><span className="inline-flex items-center gap-2"><span className="h-1.5 w-20 overflow-hidden rounded-full bg-aqua-200"><span className="block h-full bg-kelp" style={{ width: `${db.teams.length ? (n / db.teams.length) * 100 : 0}%` }} /></span><span className="tabular">{n}/{db.teams.length}</span></span></td>
                  <td className="tabular">{db.submissions.filter((x) => x.challengeId === c.id).length}</td>
                  <td className="text-deep/80">{first ? `${team(first.teamId)} at ${clock(first.at)}` : "Not yet"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
