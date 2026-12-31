# Adding a piece of the world

Three people work on this at once, each in their own copy of the repository. The rule that keeps it possible: **only edit files you own.**

| who | owns |
|---|---|
| schools | `src/schools/**`, `src/world/atlas-schools.ts`, new files `src/world/locations/<id>.ts` for places in that atlas file |
| wilds and works | `src/wilds/**`, `src/works/**`, `src/world/atlas-wilds.ts`, new files `src/world/locations/<id>.ts` for places in that atlas file |
| minds (lead) | everything else |

If you need something from a file you do not own, look again for a way through the sockets below. If there truly is none, do not edit the file: work around it,
and list the exact change you would want in your final report. The lead merges.

## The sockets
- `src/game/parts.ts` is the interface (`Part`): `settle, begin, update, hour, day, save, load, talk, prompts, marks, pages, cast, fight, arrived, death, turned, met`. Read the comments there. `make*(g)` in your
  `index.ts` returns a `Part`. It runs before `g.soc` exists: touch `g` only inside the methods. In `tools/years.mjs` (years of life, nothing drawn) `g` is a small stub: `settle/begin/hour/day/save/load/arrived/death`
  must work with only `g.soc, g.over, g.actors, g.byId, g.add, g.remove, g.day, g.hour, g.player, g.hero, g.near, g.ruin.{scar,take}, g.builtParts, g.news, g.toast, g.weather`.
- **Time**: 1 game hour = 40 s, a day = 16 min, `YEAR` = 24 days, 4 seasons (`g.soc.life.season()`, `.year()`, `.now()` = hours since the start). `hour()` also runs hundreds of times in a row when time is skipped: under 0.2 ms on average.
- **People**: `Actor` with `a.mind` (`src/sim/actor.ts`). The inside of a person is `src/sim/psyche.ts`: `facet(a,'curious')`, `value(a,'justice')`, `talent(a,'gift')` give 0..1, `agrees(a, creed)` gives -1..1. The lead is building emotions, memories,
  beliefs, secrets and scheming on top of this right now; you get all of it for free by using real people and by telling the world what happens:
  `g.soc.heed({ k, who, to, loc, good, big, text })` whenever something happens that people would mind or talk about (it is a stub today, it becomes appraisal, memory and gossip).
  `g.soc.record(kind, text, { loc, big })` writes the Chronicle. `g.soc.remember(a, text)` gives somebody a memory in their own words. `g.soc.life.bind(a, b, n)` moves a bond. `a.say(text, secs)` is a speech bubble.
  `g.soc.addPerson(s, rng, race, job, workSpot, bed)` makes a resident with a mind. The world holds ~500 people and the phone holds their save (~0.9 MB of 5): **do not add more than ~40 people in total each**, prefer people who already live there.
- **Organisations**: `g.soc.orgs` (`src/sim/orgs.ts`): `found({id, name, kind, seat, titles, way, creed, data})`, `join, leave, raise, lead, members, head, rank, title, of(a), note`. Leadership, elections, coups, schisms, defections and rivalry between
  members are the lead's job and will happen by themselves to any org that exists. Never hard-code who is in charge: ask `orgs.head(o)`. It can be somebody else tomorrow.
- **Quests**: `g.hero.quests.push(...)` through `g.accept({...})` with `kind: 'part', part: '<your part id>'`, `goal` (one line: what to do now, change it freely), `at` ({x, z}), `target` (a place id), `from` (a place id), `giver`/`giverId`, `done`, `reward: {gold, xp, tier}`.
  You advance it yourself in `update/prompts/talk/met/death`. When `done`, coming back to the giver calls `turned(q, giver)`. People die: every quest must survive its giver or target being dead (hand it to the successor, or end it with a line that means something).
- **Taught powers**: `addArts([...])` from `src/game/data.ts` registers a `Skill` with `taught: '<who teaches>'`; `g.hero.teach(id)` gives the first rank. Active ones reach your `cast(id, rank, aim)`; return true. The combat toolbox is `g.combat` (`src/game/combat.ts`: `strike, hurt, bolt, blast, knock, later, spell…`), `g.fx`, `g.ruin` (fire, craters, walls), `g.weather`.
  People have arts too: put ids in `a.mind.arts` and answer `fight(a, target, dt)`.
- **Building while the game runs**: `g.soc.raise(loc, x, z, seed, (b) => { b.house({...}) }, radius, quiet)` returns a range; `g.soc.raze(range, chance)` takes it down. Not saved: raise everything again in `begin()` after a load, same seed, same order, `quiet = true`.
  Check the ground first (`g.over.slope/h/waterAt/navAt/inside`, distance to `ATLAS` and `g.soc.sites` and to roads `g.soc.roads`).
- **Travellers**: `g.soc.form('road', settlement, toId, members, 'name', { part: '<id>', data })` makes a party of kind `road` that walks the roads by day, camps by night, can be met, robbed or killed; at the end of its route your `arrived(p, members, near)` is called.

## Style
Dense, long-lined TypeScript like the files around you, with short, dry, literate comments that say why. `/* */` instead of `//` inside one-line functions. Everything **original**: no names, characters, places, spells or lines from any existing book, game or film.
The voice: understated, dry, humane, a little funny, never quippy, never modern. People talk around the thing they mean. One good sentence beats three. No exclamation marks unless somebody is shouting. Do not use em dashes.

## Little scripted
We want a true world, not a theme park. Prefer rules that make stories over stories: a quest should come from what a real person in the simulation wants, lacks, fears or hides, and name real people, places and events (`g.soc.log`, `g.soc.hist`, `m.memory`, `m.foes`, `m.bonds`).
Hand-write the pieces (places, techniques, lines, situations); let the simulation decide who, when, where and whether. What happens must still happen when nobody is watching.

## Rules of the workshop
- No git commands of any kind except `git status` and `git diff` (the lead commits your copy). No installs. No network. Start no long-running servers; `tools/*.mjs` start and stop their own.
- Never disable or weaken a check. If something fails, fix it or report it.
- Two copies of the game run on this machine at the same time as yours. Run one browser at a time. Pictures of timing are meaningless here; do not run `tools/bench.mjs`.
- Checks, all of which must pass before you report: `npx tsc --noEmit`; `npm run build`; `node tools/years.mjs "Amber Crow 417" 48` (must end with nothing impossible found, and hours must stay cheap); `node tools/dist.mjs play` (the built game starts and runs); and pictures of every
  place you built: `node tools/shot.mjs "preview=<id>&dist=90&pitch=0.8&hour=17" shots/<id>-1.png`, then **look at them** with the Read tool, fix, and look again (close: `dist=30&pitch=0.6`, night: `hour=22`).
