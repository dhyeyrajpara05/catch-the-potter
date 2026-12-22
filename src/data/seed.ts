// Demo data so the site is explorable right away. Admins can wipe it from Settings > Start fresh.
//
// Demo flags are NOT in this file: only their salted PBKDF2 hashes are, so the public repo and the
// built site never reveal them. The organisers keep the demo flags separately.
import { hashPassword, randomSalt } from "./crypto";
import { defaultSoundboard } from "./sounds";
import { newTeamWar, newWar, HOUSES, type LedgerKind } from "./war";
import type { Challenge, DB, Hint, Submission, ThemeKey, User } from "./types";

export const DEMO_ADMIN = { username: "admin", password: "Minister@2026" };
export const DEMO_PLAYER_PASSWORD = "lumos-2026";

const DEMO_FLAG_HASHES: Record<string, [salt: string, hash: string]> = {
  c1: ["demo-c1-irdmsp9m", "bc22ca801e312da4f1df7826143e66f95304cdf8b03014004701c12a0b2e83b3"],
  c2: ["demo-c2-aa410r05", "31e840ed3c629850965a55fce76dfd5258839b93ea32523c1d6b7c0e1da66c51"],
  c3: ["demo-c3-d1zug525", "30e719f7fff395fcb71294a238a4d2afd1622ebca0770c8622e6eafcaea69294"],
  c4: ["demo-c4-qg1vcgxt", "6f5061c19d90d66b3c9a532b55b90792c31e42ec6824219e0f008267c4c9210a"],
  c5: ["demo-c5-quzsragw", "a0b0d0e7f4afc37306ad34229f593b258591abfc918c0fe8449534b5e46360b8"],
  c7: ["demo-c7-o0uybmf1", "cff5d5df34cc2a7ec864253429089a6677423d3c76faeffee060cb291ac78f6c"],
  c6: ["demo-c6-5e42s4b6", "34c27d4c95b2e5f1ece43d2403fb9117f931090c1389e0db2126243829cbaed9"],
  c8: ["demo-c8-wvjx41z0", "6e7bc43d027b8303415721bf5fd713137b8d62f58011d8db812f7d4036446b72"],
};

const iso = (minsFromNow: number) => new Date(Date.now() + minsFromNow * 60_000).toISOString();

export async function makeUser(p: Omit<User, "passwordHash" | "passwordSalt" | "createdAt"> & { password: string }): Promise<User> {
  const passwordSalt = randomSalt();
  const { password, ...rest } = p;
  return { ...rest, passwordSalt, passwordHash: await hashPassword(password, passwordSalt), createdAt: new Date().toISOString() };
}

export function emptyDB(): DB {
  return {
    version: 4,
    soundboard: defaultSoundboard(),
    demo: false,
    settings: {
      eventName: "Catch the Potter",
      tagline: "Solve. Build. Defend. Attack.",
      startsAt: null,
      endsAt: null,
      durationMinutes: 180,
      teamSize: 4,
      scoreboardVisible: true,
      freezeAt: null,
      submissionsPerMinute: 10,
    },
    users: [],
    teams: [],
    types: [
      { id: "type-1", name: "OSINT", colour: "#2F6FB3", description: "Finding answers in public places" },
      { id: "type-2", name: "Python", colour: "#2E8B57", description: "Scripting, encodings and automation" },
      { id: "type-3", name: "Data & SQL", colour: "#B4771A", description: "Reading messy records" },
      { id: "type-4", name: "Crypto", colour: "#8A4BA8", description: "Ciphers and hidden messages" },
      { id: "type-5", name: "Web", colour: "#C2452D", description: "Breaking and fixing web apps" },
      { id: "type-6", name: "Forensics", colour: "#4C5C8A", description: "Files, images and packet captures" },
    ],
    war: newWar(),
    waves: [],
    challenges: [],
    submissions: [],
    hintUnlocks: [],
    notifications: [],
  };
}

/** Admin only, no demo content. */
export async function freshDB(admin = DEMO_ADMIN): Promise<DB> {
  const db = emptyDB();
  db.users.push(await makeUser({ id: "u-admin", username: admin.username, displayName: "Event admin", role: "admin", teamId: null, mustChangePassword: true, password: admin.password }));
  return db;
}

export async function demoDB(): Promise<DB> {
  const db = await freshDB();
  db.demo = true;
  db.settings.startsAt = iso(-110);
  db.settings.endsAt = iso(180 - 110);
  db.waves = [{ id: "w1", number: 1, createdAt: iso(-110) }];
  const ch = (id: string, waveId: string | null, typeId: string, theme: ThemeKey, title: string, points: number, releaseIn: number | null, description: string, hints: Hint[] = [], maxAttempts = 0): Challenge => {
    const [flagSalt, flagHash] = DEMO_FLAG_HASHES[id];
    return { id, waveId, typeId, theme, title, points, description, hints, maxAttempts, flagSalt, flagHash, caseSensitive: false, files: [], hidden: false,
      releaseAt: releaseIn === null ? null : iso(releaseIn), createdAt: iso(-120) };
  };
  db.challenges = [
    ch("c1", "w1", "type-3", "arithmancy", "The Owlery Ledger", 100, -110,
      "The Owlery logs parcels by the crate. One crate holds 40 parcels.\n\nReceipt 101: 3 crates\nReceipt 102: 7 crates\nReceipt 103: 2 crates\nReceipt 102: 7 crates\n\nHow many parcels really went out? Submit as CTP{parcels-<number>}.",
      [{ text: "Look at the receipt numbers, not just the crates.", cost: 10 }, { text: "One receipt was copied into the ledger twice.", cost: 30 }], 10),
    ch("c2", "w1", "type-1", "divination", "The Wall Between Platforms", 150, -110,
      "Somewhere in London, half a luggage trolley sticks out of a station wall under a platform sign that isn't a whole number.\n\nWhich station is it? Submit its three-letter National Rail code as CTP{code}.",
      [{ text: "Every UK station has a three-letter code. Search the station's name with 'CRS code'.", cost: 15 }], 5),
    ch("c3", "w1", "type-4", "runes", "Runes on the Banister", 80, -110,
      "Someone scratched this into the banister of the moving staircase:\n\nTPUK-AOL-AYPJR-ZALW\n\nThe carver always moved seven steps along. Submit as CTP{...} in lower case with hyphens.",
      [{ text: "Shift each letter back by seven.", cost: 20 }], 8),
    ch("c4", "w1", "type-2", "defence", "The Endless Staircase", 200, -110,
      "A staircase has exactly 2 to the power of 1000 steps. The portrait at the top opens only if you tell it the sum of all the digits in that number.\n\nSubmit as CTP{number}."),
    ch("c5", "w1", "type-3", "arithmancy", "The Light-Fingered Teller", 250, -110,
      "The bank's day book for one vault:\n\nOpening balance: 1200 Galleons\nG-7  +340\nG-8  -125\nG-7  +340\nG-9  -60\nClosing count: 1195 Galleons\n\nHow many Galleons did the teller pocket? Submit as CTP{number}.",
      [{ text: "The same reference can't be paid in twice.", cost: 25 }, { text: "Work out what the vault should hold, then take away the closing count.", cost: 40 }], 6),
    ch("c7", null, "type-2", "potions", "The Label on the Bottle", 120, -40,
      "The bottle at the back of the potions cupboard has a label only a machine could love:\n\n77 6f 6c 66 73 62 61 6e 65\n\nWhat's inside? Submit as CTP{word}."),
    ch("c6", null, "type-6", "creatures", "First Among Equals", 300, 25,
      "A note pinned to the greenhouse door:\n\nLeave the gate shut.\nAsk before feeding.\nNever whistle.\nThey bite.\nEven the small ones.\nReturn the gloves.\nNo exceptions.\n\nSubmit the word it hides as CTP{word}."),
    ch("c8", null, "type-4", "runes", "The Restricted Shelf", 180, null, "Draft: a locked book for the last hour."),
  ];
  const teams = [
    ["t1", "Midnight Owls", ["Aarav Shah", "Meera Iyer", "Kabir Rao"]],
    ["t2", "Copper Cauldrons", ["Ananya Patel", "Rohan Das", "Isha Nair"]],
    ["t3", "Silver Quills", ["Vihaan Mehta", "Diya Kapoor", "Arjun Pillai"]],
    ["t4", "Lantern & Co", ["Saanvi Joshi", "Neel Desai", "Tara Menon"]],
    ["t5", "Broken Broomsticks", ["Reyansh Gill", "Kavya Bose", "Ishaan Roy"]],
    ["t6", "Tower Nine", ["Aditi Kulkarni", "Dev Malhotra", "Riya Sen"]],
    ["t7", "Paper Dragons", ["Yash Trivedi", "Nisha Reddy", "Om Bhatt"]],
    ["t8", "The Night Kitchen", ["Pari Chawla", "Jay Solanki", "Zoya Khan"]],
  ] as const;
  const demoSalt = randomSalt();
  const demoHash = await hashPassword(DEMO_PLAYER_PASSWORD, demoSalt); // one hash shared by all demo players
  for (const [tid, name, members] of teams) {
    db.teams.push({ id: tid, name, createdAt: iso(-200) });
    for (let i = 0; i < members.length; i++) {
      const uname = `${name.toLowerCase().replace(/[^a-z]+/g, "-").replace(/-+$/, "")}-${i + 1}`;
      db.users.push({ id: `${tid}-u${i + 1}`, username: uname, displayName: members[i], role: "player", teamId: tid, mustChangePassword: false,
        passwordSalt: demoSalt, passwordHash: demoHash, createdAt: iso(-200) });
    }
  }
  const sub = (team: string, member: number, challenge: string, mins: number, correct = true): Submission =>
    ({ id: `s-${team}-${challenge}-${mins}`, userId: `${team}-u${member}`, teamId: team, challengeId: challenge, value: correct ? "(correct flag)" : "CTP{wrong}", correct, at: iso(mins) });
  db.submissions = [
    sub("t1", 1, "c1", -100), sub("t1", 2, "c3", -92), sub("t1", 3, "c2", -75), sub("t1", 1, "c4", -20),
    sub("t2", 2, "c1", -98), sub("t2", 1, "c2", -80, false), sub("t2", 1, "c2", -78), sub("t2", 3, "c3", -70), sub("t2", 2, "c5", -12),
    sub("t3", 1, "c3", -105), sub("t3", 2, "c1", -90), sub("t3", 3, "c2", -60), sub("t3", 1, "c4", -15),
    sub("t5", 1, "c1", -84), sub("t5", 2, "c7", -30), sub("t6", 1, "c3", -72), sub("t6", 3, "c2", -50),
    sub("t7", 2, "c3", -66), sub("t7", 1, "c7", -25), sub("t8", 1, "c1", -58),
    sub("t4", 3, "c1", -86), sub("t4", 1, "c3", -81, false), sub("t4", 2, "c3", -64),
  ];
  db.hintUnlocks = [
    { id: "h1", teamId: "t4", userId: "t4-u3", challengeId: "c1", index: 0, cost: 10, at: iso(-88) },
    { id: "h2", teamId: "t2", userId: "t2-u1", challengeId: "c5", index: 0, cost: 15, at: iso(-82) },
  ];
  seedDemoWar(db);
  db.notifications = [
    { id: "n1", title: "New challenge live", body: "The Label on the Bottle (120 points) is now open. Another single challenge drops in about 25 minutes.", level: "info", at: iso(-40) },
    { id: "n2", title: "Play fair", body: "Flags look like CTP{...}. Every team must be able to explain how it got each flag.", level: "important", at: iso(-108) },
  ];
  return db;
}

/** Castles, defences and a few old battles for the demo teams. Every team starts with the same 600-Galleon purse. */
function seedDemoWar(db: DB) {
  const war = newWar();
  const now = Date.now();
  let n = 0;
  const log = (teamId: string, kind: LedgerKind, vault: number, castle: number, note: string, mins: number) =>
    war.ledger.push({ id: `g-demo-${++n}`, at: iso(mins), teamId, kind, vault, castle, note, by: "" });
  //            tiers, shield, soldiers
  const plan: Record<string, [number, number, number]> = { t1: [2, 50, 40], t2: [3, 50, 40], t3: [2, 50, 40], t4: [2, 0, 15], t5: [2, 20, 0], t6: [2, 100, 0], t7: [2, 0, 40], t8: [1, 20, 15] };
  db.teams.forEach((t, i) => {
    const [tiers, shield, soldiers] = plan[t.id];
    const w = newTeamWar(HOUSES[i % 4]);
    log(t.id, "bonus", 600, 0, "Demo starting purse", -109);
    for (let k = 0; k < tiers; k++) {
      const tier = war.config.tiers[k], at = -78 + k * 6;
      log(t.id, "build", -tier.cost, tier.cost, `Built the ${tier.name}`, at);
      log(t.id, "bonus", tier.bonus, 0, `Architect's bonus: ${tier.name}`, at);
      w.built++; w.worth += tier.cost;
    }
    if (shield) { w.shield = shield; w.shieldUntil = now + 18 * 60_000; log(t.id, "shield", -shield, 0, "Protego", -58); }
    if (soldiers) { w.soldiers = [{ n: soldiers, readyAt: now - 60_000 }]; log(t.id, "soldiers", -soldiers, 0, "Castle guard", -57); }
    war.teams[t.id] = w;
  });
  const old = (mins: number, from: string, to: string, spellId: string, damage: number) => {
    const s = war.config.spells.find((x) => x.id === spellId)!;
    log(from, "spell", -s.cost, 0, `${s.name} on ${db.teams.find((t) => t.id === to)!.name}`, mins);
    if (damage) { war.teams[to].worth -= damage; log(to, "damage", 0, -damage, `Hit by ${s.name} from ${db.teams.find((t) => t.id === from)!.name}`, mins); }
    war.attacks.unshift({ id: `a-demo-${++n}`, at: iso(mins), from, to, by: "", spellId, spell: s.name, power: s.power, shieldLost: 0, soldiersLost: s.power - damage, damage, outcome: damage ? "hit" : "repelled" });
  };
  old(-46, "t5", "t8", "stupefy", 0);
  old(-37, "t4", "t7", "confringo", 50);
  old(-24, "t7", "t4", "incendio", 15);
  old(-14, "t2", "t5", "confringo", 30);
  db.war = war;
}
