import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { Badge, Book, CastleIcon, Coin, Eye, Hammer, Helmet, Home, HOUSE, MapIcon, Scroll, ShieldIcon, SPELL_LOOK, SpellIcon, Swords, Wand } from "../components/icons";
import { sfx } from "../components/sfx";
import { CountUp, useToast } from "../components/ui";
import { vaultOf } from "../data/scoring";
import { useBackend, useDB, useNow, useUser } from "../data/store";
import { canAttack, canBuild, capOf, castleLevel, castProblem, fullWorth, PHASE_NAME, publicCastle, scoutReport, shieldNow, soldiersNow, soldiersTraining, teamWar, warOf, warPhase, type Attack } from "../data/war";
import type { CastleView, Realm } from "../realm/realm";
import { RealmView } from "../realm/RealmView";
import { ago } from "../lib/format";
import { AURA, castleViews, mmss } from "./util";

type Panel = "build" | "defend" | "log" | null;

/** One resource: engraved icon, name and number over a thin gilt gauge. */
function Bar({ icon, value, max, color, note, label }: { icon: React.ReactNode; value: number; max?: number; color: string; note?: string; label: string }) {
  return (
    <div className="flex items-center gap-2 px-2.5 py-1 text-[#E9D9B4] sm:px-3 sm:py-1.5" title={label}>
      <span className="text-[#D9B566]">{icon}</span>
      <div className="w-[62px] sm:w-[128px]">
        <div className="flex items-baseline justify-between gap-1 leading-none"><span className="hidden text-[13.5px] sm:inline">{note ?? label}</span><span className="sr-only sm:hidden">{label}</span><CountUp value={value} className="font-display text-[16px] font-bold text-[#FBEFD2] sm:text-[18px]" /></div>
        {max !== undefined && <div className="mt-1 h-[3px] bg-white/15"><div className="h-full transition-[width] duration-700" style={{ width: `${Math.min(100, (value / max) * 100)}%`, background: color, boxShadow: `0 0 9px ${color}` }} /></div>}
      </div>
    </div>
  );
}

const Round = ({ onClick, icon, label, tone, badge, pressed }: { onClick: () => void; icon: React.ReactNode; label: string; tone: string; badge?: string; pressed?: boolean }) => (
  <button className={`btn ${tone} !flex-col !gap-1 !px-2.5 !py-2 !text-[13px] sm:!min-w-[104px] sm:!text-[14.5px]`} onClick={onClick} aria-pressed={pressed}>
    {icon}<span>{label}</span>
    {badge && <span className="absolute -right-2 -top-2 rounded-[3px] border border-[#6E5528] bg-coral px-1.5 text-[13px] text-white">{badge}</span>}
  </button>
);

export default function WarRoom() {
  const be = useBackend(), db = useDB(), user = useUser()!, toast = useToast(), nav = useNavigate();
  const nowD = useNow(1000), now = nowD.getTime();
  const me = user.teamId!;
  const [mode, setMode] = useState<"home" | "map" | "target">("home");
  const [target, setTarget] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [spell, setSpell] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** While a spell is in the air the controls clear away and the shot goes widescreen. */
  const [cine, setCine] = useState(false);
  const [held, setHeld] = useState<CastleView[] | null>(null);
  const [result, setResult] = useState<Attack | null>(null);
  const realm = useRef<Realm | null>(null);

  const war = warOf(db), cfg = war.config, w = teamWar(db, me);
  const { phase, until } = warPhase(db, now);
  const vault = Math.max(0, vaultOf(db, me)), level = castleLevel(cfg, w), full = fullWorth(cfg, w.built);
  const shield = shieldNow(w, now), soldiers = soldiersNow(w, now), training = soldiersTraining(w, now);
  const shieldCap = capOf(cfg, level, "shieldCap"), soldierCap = capOf(cfg, level, "soldierCap");
  const views = useMemo(() => castleViews(db, me, now), [db, me, now]);
  const myView = views[0];
  const team = db.teams.find((t) => t.id === me);
  const nextReady = Math.min(...w.soldiers.filter((s) => s.readyAt > now).map((s) => s.readyAt));

  // An incoming attack: play it on our own castle. The Howler pop-up is shown by WarAlerts.
  const lastSeen = useRef(war.attacks.find((a) => a.to === me)?.id);
  useEffect(() => {
    const a = war.attacks.find((x) => x.to === me);
    if (!a || a.id === lastSeen.current) return;
    lastSeen.current = a.id;
    if (mode === "home" && Date.now() - Date.parse(a.at) < 15_000) {
      sfx.cast();
      void realm.current?.cast({ from: null, to: me, color: SPELL_LOOK[a.spellId]?.c ?? "#ff5a4d", power: a.power, outcome: a.outcome, label: a.outcome === "hit" ? `-${a.damage}` : "Blocked!" }).then(() => (a.outcome === "hit" ? sfx.hit() : sfx.block()));
    }
  }, [war.attacks, me, mode]);

  const go = (m: typeof mode, id: string | null = null) => { setMode(m); setTarget(id); setPanel(null); setSpell(null); setResult(null); };
  const pick = (id: string) => { if (busy) return; if (id === me) go("home"); else if (mode !== "home") go("target", id); };

  async function act(fn: () => Promise<unknown>, ok: string, sound: () => void, colors?: string[]) {
    if (busy) return;
    setBusy(true);
    try { await fn(); sound(); realm.current?.sparkle(me, colors); toast(ok, "ok"); }
    catch (e) { toast((e as Error).message, "bad"); }
    finally { setBusy(false); }
  }
  async function cast() {
    if (!spell || !target || busy) return;
    setBusy(true); setResult(null);
    // The world keeps showing the "before" picture until the spell lands, so the result isn't given away early.
    setHeld(views);
    try {
      const a = await be.castSpell(spell, target);
      setCine(true);
      await new Promise((r) => setTimeout(r, 500));
      sfx.cast();
      await realm.current?.cast({ from: me, to: target, color: SPELL_LOOK[spell]?.c ?? "#ff5a4d", power: a.power, outcome: a.outcome, label: a.outcome === "hit" ? `-${a.damage}` : "Repelled!" });
      if (a.outcome === "hit") sfx.hit(); else sfx.block();
      await new Promise((r) => setTimeout(r, 1500));
      setResult(a);
    } catch (e) { toast((e as Error).message, "bad"); }
    finally { setHeld(null); setCine(false); setBusy(false); }
  }

  const focus = mode === "home" ? me : mode === "target" ? target : null;
  const tier = cfg.tiers[w.built];
  const missing = full - w.worth;
  const rival = target ? db.teams.find((t) => t.id === target) : null;
  const rivalWar = target ? teamWar(db, target) : null;
  const rivalPub = rivalWar && publicCastle(cfg, rivalWar, now);
  const report = target ? scoutReport(db, me, target, now) : null;
  const myLog = war.attacks.filter((a) => a.to === me || a.from === me).slice(0, 25);
  const nameOf = (id: string) => db.teams.find((t) => t.id === id)?.name ?? "A former team";
  const chosen = cfg.spells.find((s) => s.id === spell);
  const buildable = canBuild(phase);

  return (
    <div className="sky relative h-[100dvh] min-h-[560px] overflow-hidden">
      <h1 className="sr-only">Room of Requirement: castle wars</h1>
      <RealmView className="!absolute inset-0" castles={held ?? views} focus={focus} interactive labels intro gloom={phase === "battle" ? 1 : 0} inset={cine ? 0 : mode === "target" ? 210 : mode === "map" ? 190 : 70} insetX={panel && mode === "home" ? 380 : 0} onPick={pick} onReady={(r) => { realm.current = r; }} />

      <div className={`pointer-events-none absolute inset-x-0 top-0 z-30 bg-black transition-[height] duration-500 ${cine ? "h-[11dvh]" : "h-0"}`} />
      <div className={`pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-black transition-[height] duration-500 ${cine ? "h-[11dvh]" : "h-0"}`} />
      <div className={`transition-opacity duration-300 ${cine ? "pointer-events-none opacity-0" : ""}`}>
      {/* top left: who we are and which phase it is */}
      <div className="absolute left-3 top-3 z-10 flex items-start gap-2 sm:left-5 sm:top-4">
        <Badge house={w.house} level={level} size={54} />
        <div>
          <p className="inked max-w-[44vw] truncate font-display text-[18px] font-bold leading-tight sm:text-[25px]">{team?.name}</p>
          <p className="hud mt-1 inline-flex flex-wrap items-baseline gap-x-2 px-2.5 py-0.5 text-[13px] font-bold sm:text-[15px]" role="status">
            {PHASE_NAME[phase]}{until && <span className="tabular text-brass">{mmss(until - now)}</span>}
          </p>
        </div>
      </div>

      {/* top right: resources */}
      <div className="hud absolute right-3 top-3 z-10 divide-y divide-[#D9B566]/20 sm:right-5 sm:top-4">
        <Bar label="Galleons" icon={<Coin size={26} />} value={vault} color="#D9B566" />
        <Bar label="Castle worth" icon={<CastleIcon size={26} />} value={w.worth} max={full || 1} color="#8fcd6a" />
        <Bar label="Shield" icon={<ShieldIcon size={26} />} value={shield} max={shieldCap || 1} color="#5aa8ff" note={shield ? `Shield ${mmss(w.shieldUntil - now)}` : undefined} />
        <Bar label="Soldiers" icon={<Helmet size={26} />} value={soldiers} max={soldierCap || 1} color="#c9b8ff" note={training ? `+${training} in ${mmss(nextReady - now)}` : undefined} />
      </div>

      {/* left rail */}
      <nav className="absolute left-3 top-[104px] z-10 flex flex-col gap-2 sm:left-5 sm:top-[116px]" aria-label="Pages">
        <Link to="/play" className="btn btn-ghost-light !p-2" title="Classes (challenges)"><Book size={28} /><span className="hidden text-[13.5px] sm:inline">Classes</span></Link>
        <Link to="/scoreboard" className="btn btn-ghost-light !p-2" title="House points"><Coin size={28} /><span className="hidden text-[13.5px] sm:inline">Points</span></Link>
      </nav>

      {/* demo helper */}
      {db.demo && be.demoRaid && mode === "home" && !panel && canAttack(phase) && (
        <button className="btn btn-ghost-light btn-sm absolute bottom-[104px] left-1/2 z-10 -translate-x-1/2 whitespace-nowrap sm:bottom-[122px]" disabled={busy}
          onClick={async () => { const a = await be.demoRaid!().catch(() => null); if (!a) toast("Your castle is still protected from the last hit. Try again in a few minutes.", "info"); }}>Demo: have a rival attack us</button>
      )}

      {/* home bar */}
      {mode === "home" && (
        <div className="absolute inset-x-0 bottom-3 z-10 flex items-end justify-center gap-2 px-2 sm:bottom-5 sm:gap-3">
          <Round tone="btn-red" icon={<Swords size={30} />} label="Attack" onClick={() => go("map")} />
          <Round tone="btn-blue" icon={<Hammer size={30} />} label="Build" pressed={panel === "build"} badge={missing > 0 ? "Repair" : undefined} onClick={() => setPanel(panel === "build" ? null : "build")} />
          <Round tone="btn-blue" icon={<ShieldIcon size={30} />} label="Defend" pressed={panel === "defend"} onClick={() => setPanel(panel === "defend" ? null : "defend")} />
          <Round tone="btn-blue" icon={<Scroll size={30} />} label="Battles" pressed={panel === "log"} onClick={() => setPanel(panel === "log" ? null : "log")} />
        </div>
      )}

      {/* map bar */}
      {mode === "map" && (
        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 to-transparent pb-3 pt-10 sm:pb-5">
          <p className="mb-2 text-center font-display text-[21px] text-white">Pick a castle to scout or attack</p>
          <div className="overflow-x-auto px-3 pb-1.5"><div className="mx-auto flex w-max items-stretch gap-2">
            <button className="btn btn-ghost-light shrink-0 !flex-col !gap-0 !text-[13.5px]" onClick={() => go("home")}><Home size={30} />Home</button>
            {views.slice(1).map((v) => (
              <button key={v.id} className="btn btn-ghost-light shrink-0 !justify-start !gap-2 !px-2.5 !text-left !text-[14px]" onClick={() => pick(v.id)}>
                <Badge house={v.house} level={v.level} size={36} />
                <span className="max-w-[130px]"><span className="block truncate">{v.name}</span><span className="block font-sans text-[14px] font-medium tracking-normal text-[#D8C7A0]">{v.safe ? "Protected" : v.damaged ? "Damaged" : AURA[v.aura]}</span></span>
              </button>
            ))}
          </div></div>
        </div>
      )}

      {/* target bar */}
      {mode === "target" && rival && rivalWar && rivalPub && (
        <div className="absolute inset-x-0 bottom-0 z-10 p-2 sm:p-4">
          <div className="night mx-auto max-w-5xl p-3 sm:p-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Badge house={rivalWar.house} level={rivalPub.level} size={42} />
              <div className="min-w-0 flex-[1_1_70%] sm:flex-1">
                <h2 className="truncate text-[21px] leading-tight sm:text-[25px]">{rival.name}</h2>
                <p className="text-[14px] font-bold text-deep/80">
                  {HOUSE[rivalWar.house].name}. {report ? <span className="text-kelp-600">Shield {report.shield}, soldiers {report.soldiers}, castle {report.worth} <span className="tabular">({mmss((w.scouted[target!] ?? 0) - now)})</span></span> : <>{AURA[rivalPub.aura]}, soldiers unknown.</>}
                  {rivalPub.safeUntil > now && <span className="text-coral"> Protected for {mmss(rivalPub.safeUntil - now)}.</span>}
                </p>
              </div>
              <div className="flex gap-2">
                <button className="btn btn-ghost-light btn-sm" onClick={() => go("map")}><MapIcon size={22} />Map</button>
                <button className="btn btn-blue btn-sm" disabled={busy || !!report || level < cfg.scoutLevel || vault < cfg.scoutCost || !buildable} title={level < cfg.scoutLevel ? `Needs castle level ${cfg.scoutLevel}` : "See this castle's exact defences for your whole team"}
                  onClick={async () => { setBusy(true); try { await be.scout(target!); sfx.block(); realm.current?.sparkle(target!, ["#58c6ff", "#ffffff"]); } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); } }}>
                  <Eye size={22} />Revelio <span className="inline-flex items-center gap-0.5">{cfg.scoutCost}<Coin size={16} /></span></button>
              </div>
            </div>
            <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-2 pt-1" role="group" aria-label="Spellbook">
              {cfg.spells.map((s) => {
                const locked = level < s.level, used = s.uses > 0 && (w.uses[s.id] ?? 0) >= s.uses;
                const ready = Math.max(w.cooldowns[s.id] ?? 0, w.lastCastAt + cfg.castGapSec * 1000), wait = ready - now, total = Math.max(s.cooldownSec, cfg.castGapSec) * 1000;
                const poor = vault < s.cost, on = spell === s.id;
                return (
                  <button key={s.id} onClick={() => setSpell(s.id)} aria-pressed={on} disabled={locked || used || busy}
                    className={`relative flex w-[100px] shrink-0 flex-col items-center overflow-hidden rounded-[3px] border px-1 pb-1 pt-1.5 text-center transition-transform ${on ? "-translate-y-1 border-[#F0D08A] bg-white/10 shadow-[0_0_26px_-2px_#D9B566]" : "border-[#6E5528] bg-aqua-200"} disabled:cursor-not-allowed`}>
                    <span className={locked || used ? "opacity-35 grayscale" : ""}><SpellIcon id={s.id} size={44} /></span>
                    <span className="mt-0.5 flex min-h-[28px] items-center font-display text-[12.5px] font-bold leading-[1.1]">{s.name}</span>
                    <span className={`mt-0.5 inline-flex items-center gap-1 rounded-[3px] px-1.5 text-[14px] font-bold ${locked || used ? "bg-black/50" : poor ? "bg-coral text-white" : "bg-black/40"}`}>
                      {locked ? `Level ${s.level}` : used ? "Used" : <>{phase === "battle" ? Math.round(s.power * cfg.battleMultiplier) : s.power} power</>}
                    </span>
                    {!locked && !used && wait > 0 && <span className="absolute inset-0 grid place-items-center text-white" style={{ background: `conic-gradient(rgb(20 16 40 / .8) ${(wait / total) * 360}deg, rgb(20 16 40 / .35) 0)` }}><b className="inked font-display text-[22px]">{Math.ceil(wait / 1000)}</b></span>}
                  </button>
                );
              })}
            </div>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
              {(() => {
                const wait = chosen ? castProblem(db, me, target!, chosen, vault, now) : null;
                return <>
                  <p className="min-w-0 flex-1 text-[15px] font-bold" role="status">
                    {result ? (result.outcome === "hit" ? <span className="text-kelp-600">{result.spell} got through: {result.damage} damage.</span> : <span className="text-coral">Repelled. Their defences held, but they're weaker now.</span>)
                      : !chosen ? (canAttack(phase) ? "Choose a spell. You pay its cost whether it lands or not." : phase === "truce" ? `No attacks until the truce ends${until ? ` in ${mmss(until - now)}` : ""}.` : "Attacks are closed right now.") : wait ?? `${chosen.name} costs ${chosen.cost} Galleons, hit or miss.`}
                  </p>
                  <button className="btn btn-red !px-9 !text-[18px]" disabled={!chosen || !!wait || busy} onClick={cast}><Wand size={26} />{busy ? "Casting…" : "Cast"}</button>
                </>;
              })()}
            </div>
          </div>
        </div>
      )}

      {/* side sheet */}
      <AnimatePresence>
        {panel && mode === "home" && (
          <motion.aside key={panel} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ duration: 0.18 }}
            className="night absolute inset-x-2 bottom-[112px] z-20 max-h-[56dvh] overflow-y-auto p-4 sm:inset-x-auto sm:bottom-auto sm:right-5 sm:top-[188px] sm:max-h-[calc(100dvh-330px)] sm:w-[390px]" aria-label={panel}>
            <button className="absolute right-3 top-3 bg-transparent px-2 text-[20px] leading-none text-deep" onClick={() => setPanel(null)} aria-label="Close">×</button>
            {panel === "build" && (
              <>
                <h2 className="text-[25px]">Build your castle</h2>
                <p className="mt-1 text-[14.5px]">What you build still counts in your score, so Galleons in stone are as good as Galleons in the vault.</p>
                {missing > 0 && (
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-[3px] border border-coral bg-coral-100 p-3">
                    <p className="text-[15px] font-bold">{missing} points of damage</p>
                    <button className="btn btn-brass btn-sm" disabled={busy || !vault || !buildable} onClick={() => act(() => be.repairCastle(), "Castle repaired", sfx.build)}>Repair {Math.min(missing, vault)}<Coin size={18} /></button>
                  </div>
                )}
                <ol className="mt-3 space-y-2">
                  {cfg.tiers.map((t, i) => {
                    const done = i < w.built, next = i === w.built, down = done && i >= level;
                    const spells = cfg.spells.filter((s) => s.level === i + 1).map((s) => s.name);
                    return (
                      <li key={t.name} className={`rounded-[3px] border p-3 ${done ? "border-kelp bg-kelp-100" : next ? "border-[#6E5528] bg-aqua-200" : "border-fin-200 bg-white"}`}>
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-display text-[18px] leading-tight"><span className="mr-1.5 text-deep/80">{i + 1}</span>{t.name}</p>
                          {done ? <span className={`font-display text-[15px] ${down ? "text-coral" : "text-kelp-600"}`}>{down ? "Knocked out" : "Built"}</span>
                            : <button className="btn btn-kelp btn-sm shrink-0" disabled={!next || busy || vault < t.cost || missing > 0 || !buildable} onClick={() => act(() => be.buildTier(), `${t.name} built. Architect's bonus: +${t.bonus}`, sfx.build)}>{t.cost}<Coin size={18} /></button>}
                        </div>
                        {(next || (!done && i === w.built + 1)) && <p className="mt-1 text-[14px]">Unlocks {spells.join(", ")}. Holds {t.shieldCap} shield and {t.soldierCap} soldiers. Pays back {t.bonus}.</p>}
                      </li>
                    );
                  })}
                </ol>
                {!tier && <p className="mt-3 text-[15px] font-bold">Your castle is complete. Now keep it standing.</p>}
              </>
            )}
            {panel === "defend" && (
              <>
                <h2 className="text-[25px]">Defend your castle</h2>
                <p className="mt-1 text-[14.5px]">Each point blocks one point of spell power. Shields take the hit first. Defences are spent Galleons and don't count in your score.</p>
                {level === 0 && <p className="mt-3 rounded-[3px] bg-coral-100 p-3 text-[15px] font-bold">Build the {cfg.tiers[0].name} first. Defences need walls.</p>}
                {([["Shield", cfg.shields, shield, shieldCap, <ShieldIcon key="s" size={34} />, `Up at once. Fades after ${cfg.shieldFadeMin} minutes; buying more resets the timer.`, "shield"], ["Soldiers", cfg.soldiers, soldiers + training, soldierCap, <Helmet key="h" size={34} />, `Ready after ${mmss(cfg.trainSec * 1000)} of training. They stay until a spell takes them down.`, "soldiers"]] as const).map(([title, items, have, cap, icon, note, kind]) => (
                  <section key={title} className="mt-4">
                    <div className="flex items-center gap-2">{icon}<h3 className="flex-1 text-[19px]">{title}</h3><span className="font-display text-[17px] tabular">{have} / {cap}</span></div>
                    <p className="text-[14px]">{note}</p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {items.map((it) => (
                        <button key={it.id} className="btn btn-blue !flex-col !gap-1 !px-1.5 !text-[13px]" disabled={busy || vault < it.points || have + it.points > cap || !buildable}
                          onClick={() => act(() => (kind === "shield" ? be.buyShield(it.id) : be.buySoldiers(it.id)), kind === "shield" ? `${it.name} raised: +${it.points} shield` : `${it.name} hired. Ready in ${mmss(cfg.trainSec * 1000)}`, kind === "shield" ? sfx.block : sfx.build, kind === "shield" ? ["#58c6ff", "#ffffff"] : undefined)}>
                          <span className="font-display text-[22px] leading-none">+{it.points}</span><span className="min-h-[30px] leading-[1.05]">{it.name}</span><span className="inline-flex items-center gap-1 text-[15px]">{it.points}<Coin size={16} /></span>
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
              </>
            )}
            {panel === "log" && (
              <>
                <h2 className="text-[25px]">Battles</h2>
                {!myLog.length && <p className="mt-2 text-[15px]">Nobody has attacked you, and you haven't attacked anyone. Yet.</p>}
                <ul className="mt-3 space-y-2">
                  {myLog.map((a) => { const inbound = a.to === me; return (
                    <li key={a.id} className={`flex items-center gap-3 rounded-[3px] border p-2.5 ${inbound ? (a.outcome === "hit" ? "border-coral bg-coral-100" : "border-kelp bg-kelp-100") : "border-fin-200 bg-white"}`}>
                      <SpellIcon id={a.spellId} />
                      <div className="min-w-0 flex-1 text-[14.5px] leading-snug">
                        <p className="font-bold">{inbound ? `${nameOf(a.from)} cast ${a.spell} at you` : `You cast ${a.spell} at ${nameOf(a.to)}`}</p>
                        <p>{a.outcome === "hit" ? `${a.damage} damage` : "Repelled"}{inbound && a.shieldLost !== undefined ? `. Blocked by shield ${a.shieldLost}, soldiers ${a.soldiersLost}` : ""}. {ago(a.at, nowD)}</p>
                      </div>
                      {inbound && a.from !== me && <button className="btn btn-red btn-sm !px-2" onClick={() => go("target", a.from)} title="Attack them back"><Swords size={22} /></button>}
                    </li>); })}
                </ul>
              </>
            )}
          </motion.aside>
        )}
      </AnimatePresence>
      {myView.built === 0 && mode === "home" && !panel && buildable && (
        <p className="hud absolute bottom-[164px] left-1/2 z-10 w-max max-w-[88vw] -translate-x-1/2 px-4 py-2 text-center text-[16px] font-bold">Only a camp so far. Press Build to raise your first walls.</p>
      )}
      {phase === "waiting" && <p className="hud absolute left-1/2 top-[38%] z-10 w-max max-w-[88vw] -translate-x-1/2 px-5 py-3 text-center text-[17px] font-bold">The gates open when the organisers start the clock. <button className="underline" onClick={() => nav("/faq")}>Read the rules</button></p>}
      </div>
    </div>
  );
}
