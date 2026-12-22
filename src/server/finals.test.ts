import { beforeEach, describe, expect, it } from "vitest";
import { DEMO_ADMIN, DEMO_PLAYER_PASSWORD } from "../data/seed";
import { finalStandings, scoreboard } from "../data/scoring";
import type { DB } from "../data/types";
import { getState, rpc, type Env } from "./engine";
import { MemoryKV } from "./kv";

const env: Env = { SESSION_SECRET: "test-secret-0123456789", SEED: "demo" };
let kv: MemoryKV;
beforeEach(() => { kv = new MemoryKV(); });
type Body = { view: DB; result?: unknown; error?: string };
const call = async (token: string | null, method: string, ...args: unknown[]) => (await rpc(kv, env, token, method, args)) as { status: number; body: Body };
const view = async (token: string | null) => ((await getState(kv, env, token, 0, 0)) as { body: Body }).body.view;
const adminTok = async () => {
  const t = ((await call(null, "login", DEMO_ADMIN.username, DEMO_ADMIN.password)).body as unknown as { token: string }).token;
  return ((await call(t, "changePassword", DEMO_ADMIN.password, "Tidal-Kelp-7392")).body as unknown as { token: string }).token;
};
const player = async () => ((await call(null, "loginMember", "t4", "t4-u1", DEMO_PLAYER_PASSWORD)).body as unknown as { token: string }).token;

describe("final results", () => {
  it("are the scoreboard: vault plus castle, highest first", async () => {
    const v = await view(await adminTok()), rows = finalStandings(v), board = scoreboard(v);
    expect(rows.map((r) => [r.teamId, r.score])).toEqual(board.map((r) => [r.teamId, r.score]));
    expect(rows.every((r) => r.score === r.vault + r.castle)).toBe(true);
  }, 30_000);

  it("stay hidden until published, then show only the frozen standings", async () => {
    const a = await adminTok(), p = await player(), t1 = (await view(a)).teams[0];
    for (const tok of [null, p]) expect((await view(tok)).finals).toBeUndefined();
    expect((await call(p, "publishFinals", true)).body.error).toMatch(/Only admins/);
    const notes = (await view(a)).notifications.length;
    await call(a, "publishFinals", true);
    const shown = async () => (await view(p)).finals!.snapshot!.find((r) => r.teamId === t1.id)!.score;
    const before = await shown();
    expect((await view(p)).finals!.snapshot!.length).toBe((await view(p)).teams.length);
    expect((await view(a)).notifications.length).toBe(notes + 1);
    // later score changes don't reach players until the admin updates the published results
    await call(a, "adjustGalleons", t1.id, 40, "Late correction");
    expect(await shown()).toBe(before);
    await call(a, "publishFinals", true);
    expect(await shown()).toBe(before + 40);
    expect((await view(a)).notifications.length).toBe(notes + 1); // only one announcement
    await call(a, "publishFinals", false);
    expect((await view(p)).finals).toBeUndefined();
  }, 30_000);

  it("has no judging left to call", async () => {
    expect((await call(await adminTok(), "updateFinals", { judges: [] })).body.error).toBeTruthy();
  }, 30_000);
});
