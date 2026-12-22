import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getState, rpc } from "../server/engine";
import { MemoryKV } from "../server/kv";
import { LocalBackend } from "./backend";
import { scoreboard, vaultOf } from "./scoring";
import { DEMO_ADMIN, DEMO_PLAYER_PASSWORD } from "./seed";
import { publicView } from "./view";
import { castleLevel, fullWorth, resolve, shieldNow, teamWar, warPhase } from "./war";

class Mem implements Storage {
  m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.get(k) ?? null; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, v); }
}
let be: LocalBackend;
beforeEach(async () => { vi.useFakeTimers(); vi.setSystemTime(new Date("2027-01-15T05:00:00Z")); be = new LocalBackend(new Mem()); await be.ready(); });
afterEach(() => vi.useRealTimers());
const as = (t: string) => be.loginMember(t, `${t}-u1`, DEMO_PLAYER_PASSWORD);
const admin = () => be.login(DEMO_ADMIN.username, DEMO_ADMIN.password);
const w = (t: string) => teamWar(be.db(), t);
/** Gives a team exact defences and a full castle. */
const set = (t: string, shield: number, soldiers: number, built = 2) => { const x = be.db().war!.teams[t]; Object.assign(x, { shield, shieldUntil: Date.now() + 1e6, soldiers: soldiers ? [{ n: soldiers, readyAt: 0 }] : [], built, worth: fullWorth(be.db().war!.config, built), safeUntil: 0 }); be.db().war!.attacks = []; };
const books = () => { for (const t of be.db().teams) { const r = scoreboard(be.db()).find((x) => x.teamId === t.id)!; expect(r.castle).toBe(w(t.id).worth); expect(r.score).toBe(r.vault + r.castle); } };

describe("attack rule", () => {
  it.each([
    [30, 20, 0, 10, 20, 0], [30, 40, 0, 0, 30, 0], [30, 30, 0, 0, 30, 0], [50, 20, 20, 10, 20, 20], [50, 10, 60, 0, 10, 40],
  ])("power %i vs shield %i + soldiers %i -> damage %i", (p, s, g, dmg, sl, gl) => {
    expect(resolve(p, s, g)).toEqual({ damage: dmg, shieldLost: sl, soldiersLost: gl });
  });
});

describe("castle war", () => {
  it("demo books balance", () => books());
  it("a 30-point spell on a 20-point shield does 10 damage and costs the attacker 30", async () => {
    set("t3", 20, 0); await as("t1");
    const before = { me: vaultOf(be.db(), "t1"), them: w("t3").worth };
    const a = await be.castSpell("incendio", "t3");
    expect(a).toMatchObject({ outcome: "hit", damage: 10 });
    expect(a.shieldLost).toBeUndefined();
    expect(vaultOf(be.db(), "t1")).toBe(before.me - 30);
    expect(w("t3").worth).toBe(before.them - 10);
    expect(w("t3").shield).toBe(0);
  });
  it("a 40-point shield blocks it and drops to 10", async () => {
    set("t3", 40, 0); await as("t1");
    const worth = w("t3").worth;
    expect(await be.castSpell("incendio", "t3")).toMatchObject({ outcome: "repelled", damage: 0 });
    expect(shieldNow(w("t3"), Date.now())).toBe(10);
    expect(w("t3").worth).toBe(worth);
  });
  it("enforces cooldown, level, protection, own castle and the siege limit", async () => {
    set("t3", 0, 0); await as("t1");
    await expect(be.castSpell("fiendfyre", "t3")).rejects.toThrow(/level 5/);
    await expect(be.castSpell("stupefy", "t1")).rejects.toThrow(/own castle/);
    await be.castSpell("stupefy", "t3");
    await expect(be.castSpell("expelliarmus", "t2")).rejects.toThrow(/recover/);
    vi.advanceTimersByTime(61_000);
    await expect(be.castSpell("stupefy", "t3")).rejects.toThrow(/protected/);
    vi.advanceTimersByTime(125_000);
    be.db().war!.attacks.push({ ...be.db().war!.attacks[0], id: "x" }, { ...be.db().war!.attacks[0], id: "y" });
    await expect(be.castSpell("stupefy", "t3")).rejects.toThrow(/siege/);
  });
  it("respects the truce, the pause and the closing minutes", async () => {
    await admin();
    await be.setWarMode("frozen");
    await as("t1");
    await expect(be.castSpell("stupefy", "t3")).rejects.toThrow(/paused/);
    await admin(); await be.setWarMode("auto");
    const s = be.db().settings;
    expect(warPhase(be.db(), Date.parse(s.startsAt!) + 60_000).phase).toBe("truce");
    expect(warPhase(be.db(), Date.parse(s.endsAt!) - 20 * 60_000).phase).toBe("battle");
    expect(warPhase(be.db(), Date.parse(s.endsAt!) - 5 * 60_000).phase).toBe("closed");
  });
  it("building moves Galleons into the castle; repairs restore it; books always balance", async () => {
    await admin(); await be.adjustGalleons("t1", 2000, "test"); await as("t1");
    const score = scoreboard(be.db()).find((r) => r.teamId === "t1")!.score;
    await be.buildTier();
    expect(scoreboard(be.db()).find((r) => r.teamId === "t1")!.score).toBe(score + 45);
    be.db().war!.teams.t1.worth -= 300;
    expect(castleLevel(be.db().war!.config, w("t1"))).toBe(2);
    be.db().war!.teams.t1.worth += 300;
    await as("t2"); set("t1", 0, 0, 3);
    await be.castSpell("reducto", "t1");
    await as("t1");
    await expect(be.buildTier()).rejects.toThrow(/Repair/);
    expect((await be.repairCastle()).repaired).toBe(75);
    books();
  });
  it("limits defences to the castle level, and shields fade", async () => {
    set("t1", 0, 0, 1); await admin(); await be.adjustGalleons("t1", 1000, "test"); await as("t1");
    await be.buyShield("protego-totalum");
    await expect(be.buyShield("protego")).rejects.toThrow(/holds up to 100/);
    vi.advanceTimersByTime(21 * 60_000);
    expect(shieldNow(w("t1"), Date.now())).toBe(0);
  });
  it("a reversal undoes damage once and keeps the history", async () => {
    set("t3", 0, 0); await as("t1"); await be.castSpell("incendio", "t3");
    const worth = w("t3").worth;
    await admin();
    const e = be.db().war!.ledger.find((x) => x.kind === "damage" && x.teamId === "t3")!;
    await be.reverseEntry(e.id, "cast during a power cut");
    expect(w("t3").worth).toBe(worth + 30);
    await expect(be.reverseEntry(e.id, "again")).rejects.toThrow(/already/);
  });
  it("a tampered score never appears: players can't use admin war tools", async () => {
    await as("t1");
    await expect(be.adjustGalleons("t1", 500, "please")).rejects.toThrow(/admins/);
    await expect(be.updateWarConfig({ safeSec: 0 })).rejects.toThrow(/admins/);
  });
});

describe("what rivals can see", () => {
  it("never sends exact rival defences, spending or worth unless scouted", async () => {
    const me = await as("t1");
    let v = publicView(be.db(), me).war!;
    expect(v.teams.t2).toMatchObject({ shield: 0, worth: 0, soldiers: [], pub: { level: 3 } });
    expect(v.teams.t2.exact).toBeUndefined();
    expect(v.ledger.filter((e) => e.teamId !== "t1").every((e) => e.kind === "war" && !e.note && !e.id)).toBe(true);
    expect(v.attacks.filter((a) => a.to !== "t1").every((a) => a.shieldLost === undefined && a.soldiersLost === undefined)).toBe(true);
    // Scores still add up from the filtered copy.
    expect(scoreboard(publicView(be.db(), me)).map((r) => [r.teamId, r.score])).toEqual(scoreboard(be.db()).map((r) => [r.teamId, r.score]));
    await be.scout("t2");
    v = publicView(be.db(), me).war!;
    expect(v.teams.t2.exact).toMatchObject({ shield: 50 });
    expect(publicView(be.db(), be.db().users.find((u) => u.id === "t4-u1")!).war!.teams.t2.exact).toBeUndefined();
  });
});

describe("server", () => {
  it("25 casts at the same moment only spend and hit once", async () => {
    vi.useRealTimers();
    const kv = new MemoryKV(), env = { SESSION_SECRET: "x".repeat(40), ADMIN_PASSWORD: "Minister@2026", SEED: "demo" };
    await getState(kv, env, null, 0, 0);
    const login = (await rpc(kv, env, null, "loginMember", ["t1", "t1-u1", DEMO_PLAYER_PASSWORD])).body as { token: string; view: ReturnType<LocalBackend["db"]> };
    const before = vaultOf(login.view, "t1");
    const all = await Promise.all(Array.from({ length: 25 }, () => rpc(kv, env, login.token, "castSpell", ["incendio", "t3"])));
    expect(all.filter((r) => r.status === 200)).toHaveLength(1);
    const after = JSON.parse(kv.data!);
    expect(vaultOf(after, "t1")).toBe(before - 30);
    expect((await rpc(kv, env, login.token, "demoRaid", [])).status).toBe(400);
  });
});
