import { AnimatePresence } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { Footer } from "../components/chrome";
import { Badge, SpellIcon, SPELL_LOOK } from "../components/icons";
import { SiteHeader, useUnread } from "../components/SiteHeader";
import { useDB, useNow, useUser } from "../data/store";
import { publicCastle, teamWar, warOf } from "../data/war";
import type { Realm } from "../realm/realm";
import { RealmView } from "../realm/RealmView";
import { Unfurl, useOwl } from "../owl/OwlPost";
import { ago, clock } from "../lib/format";
import { castleViews } from "../war/util";

/**
 * The Daily Prophet: a front page made from the organisers' posts and the latest battles. The lead picture
 * is a moving photograph, a live view of the last castle attacked. New issues are brought by owl.
 */
export default function Notifications() {
  const db = useDB(), user = useUser(), now = useNow(15000), fly = useOwl();
  const { unread, markRead } = useUnread();
  // Decide once, on arrival, whether there is anything new to deliver.
  const [open, setOpen] = useState(() => unread === 0);
  const [issue, setIssue] = useState(0);
  const newest = db.notifications[0]?.id, seen = useRef(newest);
  const send = async () => { setOpen(false); await fly(0.5, 0.42); setIssue((n) => n + 1); setOpen(true); };
  const started = useRef(false);
  useEffect(() => { if (!open && !started.current) { started.current = true; void send(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (newest && newest !== seen.current) { seen.current = newest; void send(); } }, [newest]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { markRead(); }, [db.notifications.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const war = warOf(db), battles = war.attacks.slice(0, 6), nameOf = (id: string) => db.teams.find((t) => t.id === id)?.name ?? "A former team";
  const [lead, ...rest] = db.notifications;
  const last = battles[0], subject = last?.to ?? db.teams[0]?.id;
  const minute = Math.floor(now.getTime() / 60000);
  const shot = useMemo(() => castleViews(db, user?.teamId ?? null, Date.now()).filter((v) => v.id === subject).map((v) => ({ ...v, mine: false })), [db, user?.teamId, subject, minute]);
  const realm = useRef<Realm | null>(null);
  // The photograph replays the attack every few seconds, as wizarding photographs do.
  useEffect(() => {
    if (!open || !last) return;
    const id = setInterval(() => { void realm.current?.cast({ from: null, to: last.to, color: SPELL_LOOK[last.spellId]?.c ?? "#ff8a24", power: last.power, outcome: last.outcome, label: "" }); }, 9000);
    return () => clearInterval(id);
  }, [open, last?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-3 py-8 sm:px-8">
        <h1 className="sr-only">The Daily Prophet: news from the organisers</h1>
        <div className="min-h-[70vh]">
          <AnimatePresence mode="wait">
            {open && (
              <Unfurl key={issue}>
                <article className="newsprint px-4 pb-8 pt-6 sm:px-10">
                  <header className="text-center">
                    <p className="masthead text-[clamp(38px,8.6vw,96px)]">The Daily Prophet</p>
                    <div className="dateline mt-2 flex flex-wrap items-baseline justify-between gap-x-4 text-[15px]">
                      <span>{db.settings.eventName}</span><span>{now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span><span>Brought by owl</span>
                    </div>
                  </header>

                  <div className="mt-5 grid gap-x-7 gap-y-6 md:grid-cols-[1.7fr_1fr]">
                    <section aria-label="Lead story">
                      {lead ? (
                        <>
                          {lead.level === "important" && <p className="mb-2 inline-block bg-[#2a2116] px-3 py-0.5 font-display text-[14px] font-bold text-[#EADFC4]">Important</p>}
                          <h2 className="headline text-[clamp(30px,5.4vw,56px)]">{lead.title || "News from the organisers"}</h2>
                          <p className="mt-1 text-[15px] italic">Filed at {clock(lead.at)}, {ago(lead.at, now)}</p>
                        </>
                      ) : <h2 className="headline text-[clamp(30px,5.4vw,56px)]">All quiet at the castle</h2>}
                      {shot.length > 0 && (
                        <figure className="mt-4">
                          <div className="photo relative h-[230px] sm:h-[330px]"><RealmView className="!absolute inset-0" castles={shot} focus={subject} labels={false} spin onReady={(r) => { realm.current = r; }} /></div>
                          <figcaption className="mt-1.5 text-[15px] italic">{last ? (last.outcome === "hit" ? `${nameOf(last.to)} under fire: ${last.spell} from ${nameOf(last.from)} did ${last.damage} damage.` : `${nameOf(last.to)} stands firm against ${last.spell} from ${nameOf(last.from)}.`) : `The castle of ${nameOf(subject)}, pictured tonight.`}</figcaption>
                        </figure>
                      )}
                      {lead?.body && <p className="dropcap mt-4 whitespace-pre-line text-[19px] leading-[1.5]">{lead.body}</p>}
                      {!lead && <p className="mt-4 text-[18px]">The organisers haven't posted any news yet. When they do, an owl will bring it to you on whatever page you're on.</p>}
                    </section>

                    <aside className="md:border-l md:border-[#3b2f1e]/60 md:pl-7">
                      <h2 className="headline border-b-[3px] border-double border-[#3b2f1e]/70 pb-1.5 text-[25px]">From the battlements</h2>
                      {battles.length ? (
                        <ul className="divide-y divide-[#3b2f1e]/40">
                          {battles.map((a) => { const w = teamWar(db, a.to); return (
                            <li key={a.id} className="flex gap-3 py-3">
                              <span className="grayscale-[.35] sepia-[.4]"><Badge house={w.house} level={publicCastle(war.config, w, now.getTime()).level} size={34} /></span>
                              <div><h3 className="font-display text-[17px] font-bold leading-tight">{a.outcome === "hit" ? `${a.spell} strikes ${nameOf(a.to)}` : `${nameOf(a.to)} repels ${a.spell}`}</h3><p className="text-[15.5px] leading-snug">{a.outcome === "hit" ? `${nameOf(a.from)} did ${a.damage} damage` : `${nameOf(a.from)} left empty-handed`}, {ago(a.at, now)}.</p></div>
                            </li>); })}
                        </ul>
                      ) : <p className="py-3 text-[16px]">No spells have been cast. Our correspondent is waiting by the walls.</p>}
                      <div className="mt-4 border-y-[3px] border-double border-[#3b2f1e]/70 py-3 text-center"><span className="flex justify-center"><SpellIcon id="incendio" size={40} /></span><p className="mt-1 font-display text-[17px] font-bold">Wanted: cool heads</p><p className="text-[15.5px] italic">Mind your shields. They fade.</p></div>
                    </aside>
                  </div>

                  {rest.length > 0 && (
                    <section className="mt-7 border-t-[3px] border-double border-[#3b2f1e]/70 pt-4">
                      <h2 className="sr-only">Earlier news</h2>
                      <div className="gap-7 sm:columns-2 lg:columns-3">
                        {rest.map((n) => (
                          <article key={n.id} className="mb-5 break-inside-avoid border-b border-[#3b2f1e]/40 pb-4">
                            <h3 className="headline text-[24px]">{n.title || "Update"}</h3>
                            <p className="text-[14.5px] italic">{n.level === "important" && "Important. "}{clock(n.at)}, {ago(n.at, now)}</p>
                            {n.body && <p className="mt-1.5 whitespace-pre-line text-[17px] leading-snug">{n.body}</p>}
                          </article>
                        ))}
                      </div>
                    </section>
                  )}
                </article>
              </Unfurl>
            )}
          </AnimatePresence>
        </div>
        <div className="mt-6 text-center"><button className="btn btn-ghost-light" disabled={!open} onClick={() => void send()}>{open ? "Send the owl again" : "The owl is on its way"}</button></div>
      </main>
      <Footer />
    </div>
  );
}
