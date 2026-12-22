import { useMemo } from "react";
import { Link } from "react-router-dom";
import { AgentNotice } from "../components/AgentNotice";
import { Footer, useEventClock } from "../components/chrome";
import { Badge, Coin, Hammer, HOUSE, ShieldIcon, SpellIcon, Swords, Book } from "../components/icons";
import { SiteHeader } from "../components/SiteHeader";
import { scoreboard, visibleChallenges } from "../data/scoring";
import { useDB, useNow, useUser } from "../data/store";
import { HOUSES, publicCastle, resolve, teamWar, warOf } from "../data/war";
import type { CastleView } from "../realm/realm";
import { RealmView } from "../realm/RealmView";

const SHOW: CastleView[] = [{ id: "showcase", name: "", house: "gryffindor", level: 5, built: 5, damaged: false, aura: 0, soldiers: 90, safe: false }];
const EXAMPLES = [["Shield of 20", 20, 0], ["Shield of 40", 40, 0], ["Shield of 10 and 15 soldiers", 10, 15]] as const;

export default function Landing() {
  const db = useDB(), user = useUser(), now = useNow(5000), clock = useEventClock();
  const frozen = db.settings.freezeAt && Date.parse(db.settings.freezeAt) < now.getTime() ? new Date(db.settings.freezeAt) : undefined;
  const rows = scoreboard(db, { until: frozen }).slice(0, 3);
  const live = visibleChallenges(db, now).length;
  const cfg = warOf(db).config, incendio = cfg.spells.find((s) => s.id === "incendio")!;
  const castles = useMemo(() => SHOW, []);
  const cta = user ? (user.role === "admin" ? ["/admin", "Open the dashboard"] : ["/war", "Go to your castle"]) : ["/login", "Log in and play"];
  return (
    <div className="flex min-h-screen flex-col">
      <AgentNotice />
      <section className="sky relative flex min-h-[940px] flex-col overflow-hidden lg:min-h-[min(860px,96dvh)]">
        <RealmView className="!absolute inset-x-0 bottom-0 h-[430px] lg:!left-[34%] lg:h-full" castles={castles} focus="showcase" labels={false} spin clouds={6} />
        <SiteHeader dark />
        <div className="pointer-events-none relative z-10 mx-auto w-full max-w-6xl flex-1 px-5 pt-6 text-center sm:px-8 lg:pt-[9vh] lg:text-left">
          <h1 className="inked text-[clamp(56px,11vw,128px)] leading-[.86] [-webkit-text-stroke-width:clamp(9px,1.4vw,16px)]"><span className="block">Catch the</span><span className="block text-brass">Potter</span></h1>
          <p className="mx-auto mt-5 max-w-md text-[19px] font-extrabold leading-snug text-[#13204a] lg:mx-0">Solve capture-the-flag challenges, spend your Galleons on a castle, then knock down everyone else's.</p>
          <div className="pointer-events-auto mt-6 flex flex-wrap justify-center gap-3 lg:justify-start">
            <Link to={cta[0]} className="btn btn-kelp !px-7 !py-3 !text-[22px]">{cta[1]}</Link>
            <Link to="/live" className="btn btn-line !px-5 !py-3 !text-[20px]">Watch the map</Link>
          </div>
          <p className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#13204a]/85 px-4 py-1.5 text-[16px] font-extrabold text-white">
            {clock.status === "live" ? <><span className="font-display text-[20px] tabular text-brass">{clock.text}</span>{clock.unlimited ? "elapsed" : "left"}, {live} challenge{live === 1 ? "" : "s"} open</> : clock.status === "ended" ? "This event has finished" : clock.unlimited ? "Starts at kickoff" : `Lasts ${clock.text}, starting at kickoff`}
          </p>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 sm:px-8">
        <section className="py-14">
          <h2 className="text-[38px] leading-tight">One flag, four ways to spend it</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {([[<Book key="i" size={52} />, "Solve", "Each class is a CTF category. Capture a flag and its points land in your vault as Galleons.", "bg-[#EFE0FA]"], [<Hammer key="i" size={52} />, "Build", "Raise five castle tiers. Building never lowers your score, and every tier unlocks stronger magic.", "bg-kelp-100"], [<ShieldIcon key="i" size={52} />, "Defend", "Shields go up at once but fade. Soldiers need training, then stay until a spell takes them down.", "bg-[#DDF1FF]"], [<Swords key="i" size={52} />, "Attack", "Pay for a spell and aim it at a rival. If it beats their defences, they lose the difference.", "bg-coral-100"]] as const).map(([icon, t, d, bg]) => (
              <article key={t} className={`panel flex items-start gap-4 p-5 ${bg}`}><span className="shrink-0">{icon}</span><div><h3 className="text-[25px] leading-tight">{t}</h3><p className="mt-1 text-[16.5px]">{d}</p></div></article>
            ))}
          </div>
        </section>

        <section className="grid gap-8 pb-14 lg:grid-cols-[1fr_1.25fr] lg:items-center">
          <div>
            <h2 className="text-[38px] leading-tight">The whole war fits in one subtraction</h2>
            <p className="mt-3 max-w-md text-[17px]">Spell power minus defence. Anything left over comes off the castle. If nothing is left, the attack fails, but the defence is worn down for next time.</p>
          </div>
          <div className="panel p-4 sm:p-5">
            <p className="flex items-center gap-2 text-[17px] font-extrabold"><SpellIcon id="incendio" />{incendio.name}, power {incendio.power}, cast at:</p>
            <ul className="mt-3 space-y-2">
              {EXAMPLES.map(([label, s, g]) => { const r = resolve(incendio.power, s, g), hit = r.damage > 0; return (
                <li key={label} className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border-2 px-4 py-2.5 ${hit ? "border-coral bg-coral-100" : "border-kelp bg-kelp-100"}`}>
                  <span className="text-[16px] font-bold">{label}</span>
                  <span className={`font-display text-[20px] ${hit ? "text-coral" : "text-kelp-600"}`}>{hit ? `Hit: they lose ${r.damage}` : `Repelled: ${s + g - incendio.power} left standing`}</span>
                </li>); })}
            </ul>
          </div>
        </section>

        <section className="pb-14">
          <h2 className="text-[38px] leading-tight">Four houses, every team for itself</h2>
          <p className="mt-2 max-w-2xl text-[17px]">Your house decides your colours, your castle and your common room. Points always belong to your team alone.</p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HOUSES.map((h) => { const teams = db.teams.filter((t) => teamWar(db, t.id).house === h); return (
              <li key={h} className="rounded-2xl border-[3px] border-[#1a1430] p-5 text-center" style={{ background: HOUSE[h].a, color: HOUSE[h].ink }}>
                <span className="flex justify-center"><Badge house={h} size={76} /></span><h3 className="mt-2 text-[27px] leading-tight">{HOUSE[h].name}</h3><p className="text-[15.5px] font-bold">{HOUSE[h].motto}</p>
                {teams.length > 0 && <p className="mt-3 border-t-2 border-current/30 pt-2 text-[14.5px] font-bold" style={{ borderColor: "currentColor" }}>{teams.map((t) => t.name).join(", ")}</p>}
              </li>); })}
          </ul>
        </section>

        {db.settings.scoreboardVisible && rows.some((r) => r.score > 0) && (
          <section className="pb-16">
            <div className="flex flex-wrap items-end justify-between gap-3"><h2 className="text-[38px] leading-tight">Leading right now</h2><Link to="/scoreboard" className="btn btn-line">All teams</Link></div>
            <ol className="mt-5 grid gap-3 md:grid-cols-3">
              {rows.map((r) => { const w = teamWar(db, r.teamId); return (
                <li key={r.teamId} className="panel flex items-center gap-3 p-4"><span className="font-display text-[34px]">{r.rank}</span><Badge house={w.house} level={publicCastle(cfg, w, now.getTime()).level} size={46} /><span className="min-w-0 flex-1"><span className="block truncate font-display text-[20px]">{r.teamName}</span><span className="inline-flex items-center gap-1.5 font-display text-[22px]"><Coin size={22} />{r.score}</span></span></li>); })}
            </ol>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
