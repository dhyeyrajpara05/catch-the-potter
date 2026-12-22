# Catch the Potter

A capture-the-flag event with castle wars. Teams solve challenges to earn Galleons, spend them on a castle,
shields and soldiers, and cast spells at rival castles. Built on [CTF-CORE](https://github.com/dhyeyrajpara05/CTF-CORE).

Presented by the **Deakin Research & Technology Club**.

**Live demo:** https://dhyeyrajpara05.github.io/catch-the-potter/

| Demo login | Name | Password |
| --- | --- | --- |
| Any team member | pick a team, then a name | `lumos-2026` |
| Organiser | `admin` | `Minister@2026` (you'll be asked to change it) |

## GitHub Pages or Vercel?

- **GitHub Pages** is for trying the theme. Each browser has its own private copy of the event, so teams on
  different laptops can't see or attack each other. Use "Demo: have a rival attack us" to see a raid.
- **Vercel** is for the real event: one shared database, flags and battles decided on the server.
  Setup takes about 10 minutes: [docs/VERCEL.md](docs/VERCEL.md).

## How the war works

- `damage = spell power - defence`. The shield absorbs first, then soldiers. An exact match counts as a block.
- Damage comes off the castle's worth first, then the vault. Nothing goes below zero.
- Final score = vault + castle worth. Houses are only a theme; every team scores for itself.
- No attacks in the first 30 minutes or the last 10. Spells hit 1.5 times as hard in the final battle.
- A castle is protected for 3 minutes after a hit and can be targeted at most 3 times in 10 minutes.

Every number is editable live under **Ministry > Castle war**. Every Galleon spent or lost is in the **Galleon ledger**,
where organisers can reverse spells and damage. History is never edited.

## Security

- The browser only says "cast this spell at that team". Costs, power, cooldowns and results are decided by the server.
- Each action is one compare-and-set write, so simultaneous requests can't spend the same Galleons twice (tested with 25 at once).
- Rival defences, spending and castle worth are never sent to players unless their team has scouted them.
- Flags and passwords are stored only as salted PBKDF2 hashes. Sessions are signed. Logins, flags and war actions are rate limited.

## Where things are

| Path | What |
| --- | --- |
| `src/data/war.ts` | War rules, prices and phases |
| `src/data/backend.ts` | Every action, shared by the browser demo and the server |
| `src/data/view.ts` | What each person is allowed to see |
| `src/realm/` | The 3D world (three.js); all models are made in code |
| `src/war/` | War room, Howler alerts, house reveal |
| `src/pages/admin/` | Organiser pages |

## Run it

```bash
npm install
npm run dev      # http://localhost:5173/catch-the-potter/
npm test         # rules, scoring, privacy and server tests
npm run build
```

---

An unofficial, non-commercial student event with original artwork. Not affiliated with or endorsed by the owners of Harry Potter.

## Slow computers

The site switches to a lighter version by itself when there is no graphics card. With one, it lowers sharpness and effects step by step if the frame rate drops, and remembers the setting for a day. To choose, add `?lite=1` (light) or `?lite=0` (full) after the address. News is never held up by the owl: the paper lands within about 7 seconds even on a very slow machine.
