# Building places in Paprika

You are hand-building places for an open-world high-fantasy RPG for phones. The world is real 3D geometry
rendered through a glyph shader (every surface becomes ASCII; grass, needles, sparks are line strokes; water truly
reflects). The camera looks down at ~45-60 degrees from 12-60 m away and can tilt towards the horizon.
**Silhouette, light and colour contrast matter far more than fine detail.** Players should want to explore every corner.

One file per place: `src/world/locations/<id>.ts`, default-exporting `defineLocation({...})` or, for caves, `defineCave({...})`.
Files are picked up automatically. Read these first:
- `src/world/builder.ts` - the full toolkit (`TerrainKit` = `t`, `Builder` = `b`). All prefabs and primitives are there.
- `src/world/location.ts` - the def types. `src/world/materials.ts` - materials (`MatName`) and ground kinds (`GroundName`).
- `src/world/atlas.ts` - where each place is, its radius `r`, base height `y`, and the roads/rivers near it.
- `docs/prefab-sheet.example.ts` - one call of nearly every prefab.

## Coordinates
Local metres, origin at the place's centre. **+x east, +z south, -z north.** Yaw in radians: 0 faces south (+z), PI/2 faces east (+x),
PI north, -PI/2 west. A house's door is on its yaw side. `b.at(x, z, yaw, () => {...})` opens a rotated frame whose y=0 is the ground there.
`part(shape, mat, x, y, z, sx, sy, sz, opts)`: (x,y,z) is the centre of the BASE. A person is 1.8 tall, doors ~1.5 wide, storeys ~2.9.
Heights in `t.*` are relative to the place's base height. Water `level` is relative too: overworld rivers/sea are at absolute 0, i.e. local `-y`.
Stay inside the atlas radius `r`. `t.terrain` runs before roads, `b` after. Regional roads arrive at your edge (~0.92 r) from the direction of the
neighbour in `ROADS`: compute that direction from the atlas positions, put a gate / street mouth there and connect it to your streets with `t.road`.

## What makes a place good
1. **A landmark** readable from 150 m: unique, composed from primitives, not a lone prefab. Cities need one huge landmark plus 3-5 smaller ones.
2. **A plan with a reason**: how did people grow this place here? Streets with character (a main street that bends to reveal the landmark,
   back alleys, squares, stairs), distinct districts with their own materials, colours and roof shapes. Never grids of identical houses;
   vary `w,d,floors,roof,roofMat,wall,wallColor,use`. Turn houses to face streets. Leave 3.5 m+ for main streets, 2 m+ for alleys.
3. **Verticality**: terraces, stairs, bridges, ramparts (`walk: true`), cliffs. Everything walkable must be reachable: stairs must meet decks.
4. **Light and colour**: warm pools at night, one accent colour per district. Lights cost: city <= 90, town <= 35, ruin/cave <= 30.
5. **Secrets**: every place hides 2-6 things: a chest behind a waterfall, a door in an alley, a lore note that hints at somewhere else in the atlas,
   a rooftop reachable by one odd route. Rewards scale with danger (`chest` tier 1-5).
6. **Story in objects**: a half-built wall, a shrine with fresh offerings beside a gallows, a table set for nobody. Lore stays vague and evocative.

## Things the simulation needs (settlements)
Set `settlement: { faction, pop, races, wealth, yields, slavery? }`. Simulated people live in `home` spots, work at `work` spots, buy at `market`,
drink at `tavern`, fetch water from `well` (also used to put out fires!), pray at `pray`, stand at `guard`, sit at `sit`. The `house()` prefab adds
the right spots for its `use`. Make sure every settlement has: enough beds for `pop` (houses + tavern + barracks), at least one tavern, one well or fountain
per district, a smith, a market with 3+ stalls (cities 8+), guards at each gate, one `shrine` (player respawn + fast travel), farms/mines/docks that
match `yields` (`b.spot('work', x, z, { job: 'farmer' })`, jobs: farmer miner fisher lumberjack hunter smith merchant innkeeper guard priest alchemist artisan
scribe herder miller porter ruler slaver). Add 3-8 named `npc()`s per town (6-12 per city) with 3-5 short distinctive lines each: gossip that points at
other places, a grudge, a joke, a warning. Give a few a `shop: 'smith'|'alchemist'|'general'|'magic'|'black'` or `quest: '<one sentence: what they want>'`.
Slavery exists in this world as an evil: show it honestly and without relish (cages, a market, broken chains), and leave ways to undo it.

Factions: `crown` (Vael Auren: lawful, taxes everyone), `salt` (Saltmere merchants' republic), `korr` (mountain holds), `chain` (Ushkar slavers),
`leaves` (Ysmere's court), `horn` (horned nomad clans, hate the chain), `fen` (swamp folk), `gull` (free crews / pirates), `crows` (bandits),
`cinder` (ash pilgrims waiting for something under the volcano), `free` (no master).
Races: `human`, `durn` (short, broad, mountain-born), `sylfen` (tall, long-eared, slow to forgive), `gorrak` (horned, big), `ashen` (ember-veined grey skin), `fenling` (small, wide-eyed).

## Wild places, ruins, caves
Use `lair(x, z, creature, count, {level})`, `boss(...)`, `chest`, `lore`, `door`. Creatures: wolf boar deer spider bat skeleton wraith golem bandit slaver
crab scorpion wisp drake ogre troll cultist rat. Caves: `defineCave({ id, size, wallH, water?, mood, terrain, build })`. The map starts as solid rock; carve it
with `t.carve`, `t.carveRect`, `t.tunnel` (keep a 6 m margin to the edge; tunnels 3 m+ wide). Every cave needs `b.arrive(x, z, '<location id>')` just inside and
`b.door(x, z, '<location id>', 'Climb back to …')` beside it (4 m apart). In the overworld location that holds a cave (see `CAVES` in atlas.ts) build a memorable entrance and put
`b.door(x, z, '<cave id>', 'Descend into …')` and `b.arrive(x, z, '<cave id>')` 4 m in front. Caves need 5-10 connected spaces with loops, a mood of their own
(`mood: { ambient: 0x.., ambientPower, fog: 0x.., fogDensity, music: 'cave' }`), light the player can navigate by, one set piece, one boss or mystery, one secret room.

## Budgets
Parts: city <= 5500, town <= 2000, ruin/camp <= 1000, cave <= 1400. Trees are cheap (`b.tree`, `b.grove`). Deterministic randomness only: `b.rng`, `t.rng`.

## Checking your work - you must look at it
    node tools/shot.mjs "preview=<id>&dist=90&pitch=0.8&hour=17" shots/<id>-1.png "preview=<id>&x=20&z=-10&dist=30&pitch=0.7&yaw=0.8&hour=21" shots/<id>-2.png
Takes several `query out.png [WxH]` groups and renders them in parallel; use one command with 2-3 shots. Parameters: x,z (local), yaw, pitch (radians; 1.2 = nearly top-down, 0.3 = horizon),
dist, hour (0-24), cloud, rain, inside=1 (cut away the roof of the house at x,z), fig=0. It prints parts/lights/spots counts and `errors`.
Then **Read the PNG** and be a harsh critic: Does the landmark read? Is it lively or a sprawl of boxes? Are things floating, buried, or blocking streets?
Is the road mouth connected? Look at least at: a wide shot, a top-down (pitch 1.3) plan check, a street-level shot, a night shot. Iterate at least twice per place.
Run `npx tsc --noEmit` before you finish a place.

## Rules
- Only create/edit files in `src/world/locations/` for the ids assigned to you. If the toolkit has a bug or lacks something essential, do not edit it: work around it with primitives and
  mention it in your final report. Someone else is editing the rest of the code while you work.
- No git commands. Do not start long-running servers. Do not install packages.
- Everything must be original: no names, characters or places from existing games, films or books.
