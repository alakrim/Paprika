import { mix, shade } from '../builder';
import type { Pt } from '../builder';
import { defineLocation } from '../location';
import type { MatName } from '../materials';

// Vael Auren, the Crowned City. A pale hill cut into three terraces around the cathedral-palace,
// whose great crown-spire broke and never fell. The higher you live, the whiter your stone.
//   ground  - market & bell tower (S), inns (SE), tombs (NE), garrison (N), the Mire slums (NW/W), crafts (SW)
//   tier 1  - merchants (E), guildsmen (W), the aqueduct
//   tier 2  - scholars (W), the Queen's garden and its great tree (E), cistern (N)
//   summit  - the Seat

const CZ = -10; // centre of the hill
const T = [{ r: 62, lo: 0, hi: 5 }, { r: 42, lo: 5, hi: 10 }, { r: 23, lo: 10, hi: 16 }] as const;
/** polar position around the hill: a=0 is south, +PI/2 east */
const P = (a: number, d: number): [number, number] => [Math.sin(a) * d, CZ + Math.cos(a) * d];
/** flights of stairs: angle, tier index, width */
const STAIRS: [number, number, number][] = [
  [0, 0, 10], [1.62, 0, 5], [-1.3, 0, 5], [2.95, 0, 4],
  [0, 1, 8], [2.35, 1, 4], [-2.4, 1, 4],
  [0, 2, 7], [2.72, 2, 1.8],
];
const CASCADE = -1.95;
const GATES = { s: [33, 92], e: [97, 27], w: [-81, 56], n: [-31, -105] } as const;
const CANAL: Pt[] = [P(CASCADE, 67), P(CASCADE, 82), [-98, -44], [-112, -50], [-126, -52]];
const WALL = 0xc6c0b0;

export default defineLocation({
  id: 'vael-auren',
  tagline: 'Three stone terraces rising round a shattered spire, where crown taxes still climb higher than the water.',
  settlement: { faction: 'crown', pop: 48, races: { human: 12, durn: 2, sylfen: 1, fenling: 2, gorrak: 1 }, wealth: 4, yields: { food: 2, cloth: 2, herbs: 1 } },

  terrain(t) {
    t.terraces(0, CZ, [[62, 5], [42, 10], [23, 16]], 2.5);
    t.river(CANAL, 6, 1.4, -0.6);

    // the Mire: trodden mud against the western wall
    t.paintFn(0, CZ, 101, (x, z, d) => {
      const a = Math.atan2(x, z - CZ);
      return d > 65 && a > -2.65 && a < -1.05 && Math.abs(a - CASCADE) > 0.07 ? (t.rng.chance(0.2) ? 'mud' : 'dirt') : null;
    });
    // ring streets
    t.paintFn(0, CZ, 101, (x, z, d) => {
      const a = Math.atan2(x, z - CZ);
      if (d > 68 && d < 73 && !(a > -2.6 && a < -1.1)) return 'cobble';
      if (d > 45 && d < 50) return 'cobble';
      if (d > 26.5 && d < 30) return 'flagstone';
      return null;
    });
    // summit and market pavements
    t.paint(0, CZ, 22.5, 'tile', 0);
    t.paintRect(0, 76, 40, 27, 'flagstone');
    t.paintRect(0, 76, 12, 27, 'tile');
    t.paintRect(0, 12, 8, 20, 'carpet');
    // gardens
    t.paintFn(0, CZ, 41, (x, z, d) => { const a = Math.atan2(x, z - CZ); return d > 30 && a > 0.95 && a < 2.15 ? (d < 33 ? 'flowers' : 'meadow') : null; });
    t.paintFn(0, CZ, 100, (x, z, d) => { const a = Math.atan2(x, z - CZ); return d > 74 && a > 1.35 && a < 2.55 ? 'meadow' : null; });

    // gates to their roads
    t.road([GATES.s, [38, 103], [42, 116]], 5.5, 'cobble', false);
    t.road([GATES.s, [22, 82], [8, 70], [0, 66]], 5.5, 'cobble', false);
    t.road([GATES.e, [106, 32], [118, 37]], 5, 'cobble', false);
    t.road([GATES.e, [80, 20], [70, 12]], 5, 'cobble', false);
    t.road([GATES.w, [-89, 64], [-98, 73]], 5, 'cobble', false);
    t.road([GATES.w, [-64, 44], [-54, 34]], 5, 'cobble', false);
    t.road([GATES.n, [-46, -110], [-63, -104]], 4, 'path', false);
    t.road([[92, -79], [63, -102], [30, -115], [-4, -116], GATES.n], 4, 'path', false);
    t.road([GATES.n, [-26, -90], [-22, -76]], 4.5, 'cobble', false);
    // the fields outside
    t.paintRect(-24, 114, 28, 13, 'wheat', 0.1);
    t.paintRect(72, 84, 22, 14, 'farm', -0.7);
    t.paintRect(112, -14, 14, 30, 'wheat', 0.05);
  },

  build(b) {
    // ================================================================ helpers
    /** a street-front building you cannot enter: the bulk of the city */
    const shell = (x: number, z: number, yaw: number, w: number, d: number, floors: number, o: { wall: MatName; col: number; roof: 'gable' | 'hip' | 'flat' | 'dome'; rm: MatName; rc: number; rh?: number; trim?: number; lit?: number }) => {
      b.at(x, z, yaw, () => {
        const h = floors * 2.7, rh = o.rh ?? Math.min(w, d) * 0.55;
        b.box(o.wall, 0, -0.6, 0, w, h + 0.6, d, { color: o.col });
        if (o.roof === 'gable') b.part('gable', o.rm, 0, h, 0, d + 0.6, rh, w + 0.5, { yaw: Math.PI / 2, color: o.rc, solid: false });
        if (o.roof === 'hip') b.part('hip', o.rm, 0, h, 0, w + 0.7, rh, d + 0.7, { color: o.rc, solid: false });
        if (o.roof === 'flat') { b.box(o.wall, 0, h, 0, w + 0.3, 0.35, d + 0.3, { color: shade(o.col, 1.1), solid: false }); b.box(o.rm, w * 0.18, h + 0.3, -d * 0.1, w * 0.45, 1.3, d * 0.5, { color: o.rc, solid: false }); }
        if (o.roof === 'dome') { b.box(o.wall, 0, h, 0, w + 0.3, 0.3, d + 0.3, { color: shade(o.col, 1.1), solid: false }); b.dome(o.rm, 0, h + 0.3, 0, Math.min(w, d) * 0.4, rh, { color: o.rc, solid: false }); }
        b.box('darkwood', b.rng.range(-w * 0.2, w * 0.2), 0, d / 2, 1.2, 2.1, 0.12, { ghost: true, color: 0x35251a });
        if (o.trim !== undefined) b.box('darkwood', 0, 2.6, 0, w + 0.14, 0.2, d + 0.14, { solid: false, color: o.trim });
        for (let f = 0; f < floors; f++) for (const s of [-1, 1]) {
          if (f === 0 && floors > 1) continue;
          if (b.rng.chance(0.8)) b.box('glow', s * w * 0.26, f * 2.7 + 1.0, d / 2, 0.7, 0.95, 0.12, { night: true, color: o.lit ?? 0xffb454, ghost: true });
          if (b.rng.chance(0.35)) b.box('glow', (s * w) / 2, f * 2.7 + 1.0, b.rng.range(-d * 0.25, d * 0.25), 0.12, 0.95, 0.7, { night: true, color: o.lit ?? 0xffb454, ghost: true });
        }
      });
    };
    /** a flight of stairs up one tier */
    for (const [a, i, w] of STAIRS) {
      const t = T[i], run = i === 2 ? 13 : 11;
      const [x, z] = P(a, t.r - 1.5 + run / 2);
      b.stairs(x, z, a, w, run, t.hi - t.lo, 'whitestone', t.lo, 0xcfc9b8);
      for (const s of [-1, 1]) {
        const off = (s * (w / 2 + 0.45));
        const top = P(a, t.r), bot = P(a, t.r - 1.5 + run);
        const tx = Math.cos(a) * off, tz = -Math.sin(a) * off;
        b.beam('whitestone', [top[0] + tx, t.hi + 0.6, top[1] + tz], [bot[0] + tx, t.lo + 0.7, bot[1] + tz], 0.55, { color: 0xb4ae9e });
        b.box('whitestone', bot[0] + tx, t.lo - 0.2, bot[1] + tz, 1.1, 1.8, 1.1, { yaw: a, color: 0xd6d0c0 });
      }
    }
    // ---------------- retaining walls of the terraces, with buttresses and a parapet
    T.forEach((t, ti) => {
      const R = t.r + 1.25, n = Math.round((Math.PI * 2 * R) / 4.4), step = (Math.PI * 2) / n;
      const gaps = [...STAIRS.filter((s) => s[1] === ti).map((s) => [s[0], (s[2] / 2 + 0.9) / R]), [CASCADE, 3.1 / R]];
      for (let k = 0; k < n; k++) {
        const a = -Math.PI + (k + 0.5) * step;
        const parts: number[][] = [[a - step / 2, a + step / 2]];
        for (const [ga, gw] of gaps) for (let j = parts.length - 1; j >= 0; j--) {
          const [p0, p1] = parts[j];
          const c = Math.atan2(Math.sin(ga - a), Math.cos(ga - a)) + a;
          if (c + gw <= p0 || c - gw >= p1) continue;
          parts.splice(j, 1);
          if (c - gw > p0) parts.push([p0, c - gw]);
          if (c + gw < p1) parts.push([c + gw, p1]);
        }
        for (const [p0, p1] of parts) {
          const m = (p0 + p1) / 2, L = (p1 - p0) * R;
          if (L < 0.5) continue;
          const col = shade([0x827e74, 0x928e82, 0xa29e90][ti], b.rng.range(0.93, 1.06));
          const [x, z] = P(m, R), [px, pz] = P(m, R + 1.15);
          b.box('whitestone', x, t.lo - 1, z, L + 0.25, t.hi - t.lo + 1.05, 2.7, { yaw: m, color: col });
          b.box('whitestone', px, t.hi, pz, L + 0.2, 0.75, 0.45, { yaw: m, color: shade(col, 1.45) });
          b.box('whitestone', ...((): [number, number, number] => { const [sx, sz] = P(m, R + 1.42); return [sx, t.hi - 0.75, sz]; })(), L + 0.2, 0.3, 0.3, { yaw: m, color: shade(col, 1.3), solid: false });
          if (k % 3 === 0 && L > 3) { const [bx, bz] = P(m, R + 1.6); b.part('taper', 'stone', bx, t.lo - 0.5, bz, 1.5, t.hi - t.lo + 0.6, 1.3, { yaw: m, color: shade(col, 0.82) }); }
          if (k % 7 === 3 && L > 3) { const [bx, bz] = P(m, R + 1.5); b.cloth(bx, t.lo + 1.2, bz, 1.5, t.hi - t.lo - 1.4, 0x7a2430, { yaw: m }); }
        }
      }
    });

    // ================================================================ the Seat: cathedral-palace and the broken crown
    b.at(0, CZ, 0, () => {
      b.building(14, 18, true, () => {
        const col = 0xd8d2c2;
        const wallBox = (x: number, z: number, sx: number, sz: number, h = 13, y = 0) => b.box('whitestone', x, y, z, sx, h, sz, { color: col });
        wallBox(0, -15.4, 16, 1.2); wallBox(-7.4, -4, 1.2, 22); wallBox(7.4, -4, 1.2, 22);
        wallBox(-5.25, 7, 5.5, 1.2); wallBox(5.25, 7, 5.5, 1.2); wallBox(0, 7, 5, 1.2, 6.5, 6.5);
        b.part('arch', 'marble', 0, -0.2, 7.9, 7.6, 7.6, 1, { color: 0xe4dfd0 });
        // apse
        b.cyl('whitestone', 0, 0, -16, 5, 10, { color: col }); b.dome('slate', 0, 10, -16, 5.4, 4, { color: 0x34466a, solid: false });
        // nave roof and transepts
        b.part('gable', 'slate', 0, 13, -4, 23.6, 7.5, 17, { yaw: Math.PI / 2, color: 0x36486c, solid: false });
        for (const s of [-1, 1]) {
          b.box('whitestone', s * 10.6, 0, -7, 5.6, 10, 8, { color: col });
          b.part('gable', 'slate', s * 10.6, 10, -7, 5.8, 4.6, 8.8, { color: 0x36486c, solid: false });
          b.box('glow', s * 13.45, 3, -7, 0.14, 5, 2.2, { night: true, color: s > 0 ? 0x5878e8 : 0xe85848, ghost: true });
          for (const z of [-13, -1.5, 3]) {
            b.part('taper', 'whitestone', s * 9.4, -0.3, z, 1.5, 9, 1.8, { color: 0xc4beae });
            b.beam('whitestone', [s * 9.4, 8.4, z], [s * 7.8, 12.4, z], 0.6, { color: 0xc4beae });
            b.cone('gold', s * 9.4, 8.7, z, 0.45, 2, { solid: false });
          }
          for (const z of [-11, -0.5, 4.5]) b.box('glow', s * 8.05, 3.5, z, 0.14, 6, 1.3, { night: true, color: [0xffc050, 0x5878e8, 0xe85848][Math.abs(Math.round(z)) % 3], ghost: true });
        }
        // rose window over the door
        b.part('ring', 'gold', 0, 7.6, 7.75, 4.6, 4.6, 2, { solid: false });
        b.part('cyl', 'glow', 0, 9.9, 7.3, 3.6, 0.9, 3.6, { pitch: Math.PI / 2, night: true, color: 0xf0a060, solid: false });
        for (let i = 0; i < 4; i++) b.box('gold', 0, 9.82, 8.25, 3.9, 0.16, 0.1, { roll: (i / 4) * Math.PI, solid: false });
        // façade towers: one whole, one that lost its head
        b.tower(-10.2, 6.6, { r: 2.6, h: 25, mat: 'whitestone', color: col, square: true, top: 'spire', roofMat: 'slate', roofColor: 0x2e4066, flag: 0x8a2030 });
        b.tower(10.2, 6.6, { r: 2.6, h: 19, mat: 'whitestone', color: col, square: true, top: 'none' });
        for (const [x, z, h] of [[8.4, 5, 3.4], [11.8, 5.2, 1.6], [11.6, 8.2, 4.8], [8.8, 8.2, 2.2]] as const) b.part('pyramid', 'whitestone', x, 19, z, 1.5, h, 1.5, { color: col, solid: false, roll: (x - 10) * 0.05 });

        // ---- the crown-spire ----
        const cz = -7;
        b.cyl('whitestone', 0, 13, cz, 6, 14, { color: col, solid: false });
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          b.part('taper', 'whitestone', Math.sin(a) * 6.3, 13, cz + Math.cos(a) * 6.3, 1.2, 15.5, 1.2, { yaw: a, color: 0xeae5d6, solid: false });
          b.cone('gold', Math.sin(a) * 6.3, 28.4, cz + Math.cos(a) * 6.3, 0.55, 2.2, { solid: false });
          b.box('glow', Math.sin(a + 0.31) * 6, 19, cz + Math.cos(a + 0.31) * 6, 0.9, 5.5, 0.25, { yaw: a + 0.31, night: true, color: 0xffd080, ghost: true });
        }
        b.cyl('gold', 0, 26.6, cz, 6.6, 1.1, { solid: false });
        b.cyl('whitestone', 0, 27.6, cz, 4.8, 6.5, { color: col, solid: false });
        b.cyl('gold', 0, 33.8, cz, 5.9, 1.2, { solid: false });
        // the crown: eight great points, three broken off
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + 0.2, s = Math.sin(a), c = Math.cos(a);
          const broken = i === 1 || i === 2 || i === 5;
          if (!broken) {
            b.part('pyramid', 'gold', s * 6, 34.8, cz + c * 6, 2.6, i % 2 ? 8 : 11.5, 1.4, { yaw: a, pitch: 0.2, solid: false, color: 0xe8ba48 });
            b.sphere('glow', s * 7.9, i % 2 ? 42.9 : 46.3, cz + c * 7.9, 0.55, { glow: true, color: 0xffe0a0, solid: false });
          } else b.part('pyramid', 'gold', s * 6, 34.8, cz + c * 6, 2.6, 2.4 + i * 0.25, 1.4, { yaw: a, pitch: 0.18, roll: 0.25, solid: false, color: 0xa88838 });
        }
        // the snapped central spire, its tip still hanging in the air
        b.part('taper', 'whitestone', 0, 34, cz, 4.2, 10, 4.2, { color: col, solid: false });
        for (const [x, z, h] of [[-0.9, -0.5, 3.2], [0.7, 0.6, 1.8], [0.3, -0.9, 2.4]] as const) b.part('pyramid', 'whitestone', x, 43.8, cz + z, 1.1, h, 1.1, { color: col, solid: false });
        const heart = b.part('crystal', 'glow', 0, 47.5, cz, 1.8, 4.4, 1.8, { glow: true, color: 0xffd890, solid: false });
        b.light(0, 49, cz, 0xffd080, 2.6, 34, { part: heart, flicker: 0.05 });
        b.part('taper', 'slate', 2.2, 54, cz - 1, 2.8, 5.5, 2.8, { roll: -0.38, pitch: 0.12, color: 0x36486c, solid: false });
        b.part('pyramid', 'gold', 4.25, 59, cz - 1.6, 1.8, 5, 1.8, { roll: -0.38, pitch: 0.12, solid: false });
        for (const [x, y, z, s] of [[1.6, 52.2, -5.5, 0.9], [-2.4, 50.5, -8, 0.7], [3.6, 46, -5, 0.5], [-3, 55, -6, 0.45], [7.5, 41, -3, 0.8], [6.2, 44.5, -1.5, 0.45]] as const) b.part('rock', 'whitestone', x, y, z, s * 1.3, s, s, { yaw: x, roll: y, solid: false, color: col });

        // ---- the throne hall ----
        b.box('cloth', 0, 0.02, -2, 3, 0.05, 17, { ghost: true, color: 0x7a1c22 });
        for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { b.pillar(s * 4.4, 3.5 - i * 4.6, 9, 0.55, 'marble'); if (i < 3) b.cloth(s * 6.6, 3, 1.2 - i * 4.6, 1.6, 6.5, 0x8a2430, { yaw: Math.PI / 2 }); }
        b.box('marble', 0, 0, -13, 8, 0.45, 3.6, { walk: true }); b.box('gold', 0, 0.45, -13.6, 1.8, 0.7, 1.4); b.box('gold', 0, 1.15, -14.2, 1.8, 2.6, 0.3); b.cone('gold', -0.8, 3.75, -14.2, 0.25, 1); b.cone('gold', 0.8, 3.75, -14.2, 0.25, 0.4);
        b.brazier(-3.4, -12.4, 0.9, 0xffc060); b.brazier(3.4, -12.4, 0.9, 0xffc060);
        b.light(0, 6, -3, 0xffc478, 1.1, 16);
        b.spot('work', 0, -12, { job: 'ruler' }); b.spot('work', -2.5, -9, { job: 'priest' }); b.spot('work', 4, 0, { job: 'scribe' });
        for (let i = 0; i < 6; i++) b.spot('pray', i % 2 ? 2 : -2, -2 - i);
        b.spot('guard', -3.5, 9); b.spot('guard', 3.5, 9);
      });
    });
    b.npc(0, CZ - 9.5, { name: 'Regent Ilsabet Vaun', role: 'ruler', color: 0x6a1a3a, lines: ['The gilded seat is only stone and oak, yet I hold it so no sharper claimant puts the city to the torch.', 'Every terrace of Vael Auren suspects the tier above of hoarding grain and coin, and each terrace judges rightly.', 'Saltmere offers us silver at steep interest while Ushkar sends parchment offers of its own. I burned the slaver envoy\'s seal before the council.', 'The crown spire split the night my brother descended beneath the cathedral, and he has not returned to court.'], quest: 'Learn what her brother found beneath the catacombs.' });
    // summit garden
    for (const s of [-1, 1]) {
      b.statue(s * 14.5, CZ + 11, 5.5, 'marble', 0, s < 0 ? 'sword' : 'orb');
      for (let i = 0; i < 4; i++) { const [x, z] = P(s * (1.9 + i * 0.26), 19.3); b.tree('cypress', x, z, 0.75); }
      b.bench(s * 17, CZ + 3, (-s * Math.PI) / 2);
      b.lamp(s * 6, CZ + 19, 0xffc878, 3.2); b.brazier(s * 5.2, CZ + 11.5, 1.1, 0xffb050);
    }
    // the point that fell the night it happened, never moved
    b.part('pyramid', 'gold', -20, 16.9, CZ - 3.5, 2.6, 9, 1.4, { pitch: Math.PI / 2 - 0.1, yaw: -0.3, color: 0xb89440 });
    b.rocks(-19, CZ - 1, 2.5, 5, 0.4, 0.9, 'whitestone');
    b.lore(-17.5, CZ + 0.5, 'The fallen point', 'No mason will lay a chisel to this gilded horn, and someone has chalked beneath its lip: "It did not snap from wind; something beneath the hill pulled it down."');
    b.chest(19.5, CZ - 9, 4, { hidden: true });
    b.lore(17, CZ - 12, 'Graffiti behind the apse', '"Found the mason\'s narrow stair. From the cistern walk you can step straight into the royal rose beds without saluting a single watchman."');

    // ================================================================ processional: statues and lamps down to the market
    for (const [x, d, h] of [[6.5, 35, 4.5], [-6.5, 35, 4.5], [7.5, 58, 4], [-7.5, 58, 4], [9, 77, 5], [-9, 77, 5]] as const) b.statue(x, CZ + d, h, 'marble', x > 0 ? -Math.PI / 2 : Math.PI / 2, d === 58 ? 'sword' : 'robed');
    for (const d of [29, 40, 51]) for (const s of [-1, 1]) b.lamp(s * 5.6, CZ + d, 0xffc070, 3.4);
    for (const s of [-1, 1]) { b.banner(s * 6.2, CZ + 76.5, 0x8a2430, 7.5); b.tree('cypress', s * 11, CZ + 50, 0.8); b.tree('cypress', s * 11, CZ + 31, 0.8); }

    // ================================================================ tier 2: scholars, the Queen's garden, the cistern
    // the Athenaeum: a round library tower with a blue dome and a brass orrery
    const [lx, lz] = P(-1.55, 34.5);
    b.tower(lx, lz, { r: 4.6, h: 17, mat: 'whitestone', color: 0xcac6bc, top: 'dome', roofMat: 'tile', roofColor: 0x2a5a8a, lit: 0x88c8ff });
    b.cyl('gold', lx, 10 + 22, lz, 0.25, 3.5, { solid: false });
    for (const [s, p, r] of [[7, 0.3, 0], [5.2, -0.5, 0.7], [3.6, 0.9, -0.4]] as const) b.part('ring', 'gold', lx, 10 + 25 - s / 2, lz, s, s, 3, { pitch: p, roll: r, yaw: p * 3, solid: false });
    b.sphere('glow', lx, 10 + 25, lz, 0.6, { glow: true, color: 0x78c0ff, solid: false });
    b.light(lx, 36, lz, 0x78b0ff, 1.4, 18);
    {
      const [x, z] = P(-1.0, 35); b.house({ x, z, yaw: -1.0 + Math.PI, w: 10, d: 7, floors: 2, use: 'library', wall: 'whitestone', frame: null, roof: 'hip', roofMat: 'tile', roofColor: 0x2e5478, lit: 0xa8d0ff });
      const [x2, z2] = P(-2.0, 34.5); b.house({ x: x2, z: z2, yaw: -2.0 + Math.PI, w: 7, d: 6, floors: 2, wall: 'whitestone', roof: 'gable', roofMat: 'slate', roofColor: 0x3a4a78, lit: 0xffc878 });
    }
    b.npc(...P(-1.35, 28), { name: 'Archivist Pell', role: 'scribe', race: 'sylfen', shop: 'magic', lines: ['Step lightly among the stacks; the parchment bindings are older than the mortar around them.', 'A ruined observatory sits beyond the red canyons, and its final dispatch to our Athenaeum held a single word: Falling.', 'My elders remember when the great spire stood whole, and they also remember which treasury paid the Durn masons to raise it.', 'The catacombs beneath this hill predate the first royal charter. Vael Auren was built over them to keep them sealed.'] });
    // the Queen's garden and its great tree
    { const [x, z] = P(1.55, 34.5); b.tree('giant', x, z, 0.52); b.cyl('marble', x, 10 - 0.3, z, 3, 0.7, { walk: true, color: 0xcac4b4 }); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; b.bench(x + Math.sin(a) * 4, z + Math.cos(a) * 4, a); } }
    { const [x, z] = P(1.12, 34); b.fountain(x, z, 0.7); }
    { const [x, z] = P(2.02, 34.5); b.fountain(x, z, 0.6); }
    for (const a of [0.86, 1.3, 1.82, 2.18]) { const [x, z] = P(a, 39); b.tree(a % 1 > 0.5 ? 'maple' : 'birch', x, z, 0.8); const [x2, z2] = P(a + 0.1, 33); b.grove('bush', x2, z2, 1.6, 3, 0.6, 0.8); }
    b.lamp(...P(1.34, 29), 0xffc878); b.lamp(...P(1.95, 29), 0xffc878);
    b.npc(...P(1.7, 29.5), { name: 'Gardener Mott', role: 'farmer', lines: ['This great tree was a waist high sapling when the first king tipped his crown to it.', 'Royal roses thrive on bone meal, though the priests down by the crypts complain whenever I ask where the sacks come from.', 'Up north in the bone orchard the bark grows chalk white. I took a green cutting once and swore the sap hissed like wet wood on coals.'] });
    // noble houses: white and gold
    for (const [a, w, d, roof, rc] of [[0.42, 6.5, 6.5, 'dome', 0x3a7a72], [-0.4, 7, 7, 'dome', 0xa8842c], [-0.68, 6, 6, 'hip', 0x8a2a3a], [0.66, 6, 6, 'flat', 0xd2ccbc]] as const) {
      const [x, z] = P(a, 34.5);
      b.house({ x, z, yaw: a + Math.PI, w, d, floors: 2, wall: roof === 'flat' ? 'marble' : 'whitestone', frame: null, roof, roofMat: roof === 'flat' ? 'marble' : rc === 0xa8842c ? 'gold' : 'tile', roofColor: rc, roofH: 2.6, base: 'marble', chimney: false, lit: 0xffd088 });
    }
    // cistern and aqueduct on the north side
    b.box('whitestone', 0, 9.8, CZ - 34, 9, 1.0, 8, { color: 0xbcb6a6 }); b.box('water', 0, 10.75, CZ - 34, 7.8, 0.12, 6.8, { ghost: true, color: 0x2a5668 });
    b.spot('well', 0, CZ - 29);
    for (let i = 0; i < 9; i++) {
      const z = CZ - 40 - i * 7.6, g = Math.min(b.g(0, z - 3.6), b.g(0, z), b.g(0, z + 3.6));
      if (Math.abs(z - GATES.n[1]) < 3) continue;
      b.part('arch', 'whitestone', 0, g - 0.4, z, 8, 12.9 - g, 2.4, { yaw: Math.PI / 2, color: shade(0xb4ae9e, b.rng.range(0.94, 1.06)) });
    }
    b.box('whitestone', 0, 12.4, CZ - 68.4, 3.2, 0.3, 65, { walk: true, solid: false, color: 0xc4beae });
    for (const s of [-1, 1]) b.box('whitestone', s * 1.45, 12.7, CZ - 68.4, 0.3, 0.55, 65, { solid: false, color: 0xcac4b4 });
    b.box('water', 0.55, 12.72, CZ - 68.4, 1.3, 0.08, 64, { ghost: true, color: 0x3a7088 });
    b.stairs(-2.6, CZ - 38.5, Math.PI / 2, 1.8, 3.4, 2.7, 'whitestone', 10);
    b.chest(-0.8, CZ - 56, 3, { hidden: true, y: 12.7 });
    b.waterfall(0, CZ - 37.7, 0, 2.6, 2, 10.6);
    // the back stair: a pot of roses and a guard who is never there
    b.grove('bush', ...P(2.55, 24.5), 1.2, 3, 0.7, 0.9);

    // ================================================================ the western cascade
    T.forEach((t, i) => {
      const [x, z] = P(CASCADE, t.r + 2.9);
      b.waterfall(x, z, CASCADE, 4, t.hi - t.lo + 0.3, t.lo);
      for (const s of [-1, 1]) { const [px, pz] = P(CASCADE + (s * 3.1) / (t.r + 2), t.r + 2.2); b.box('whitestone', px, t.lo - 0.5, pz, 1.3, t.hi - t.lo + 2.2, 1.8, { yaw: CASCADE, color: 0xd6d0c0 }); b.cone('gold', px, t.hi + 1.7, pz, 0.6, 1.6, { solid: false }); }
      const from = i === 0 ? t.r + 4 : t.r + 3.2, to = i === 0 ? 67 : T[i - 1].r + 2.4;
      const [mx, mz] = P(CASCADE, (from + to) / 2);
      if (i > 0) b.box('water', mx, t.lo - 0.02, mz, 3.4, 0.14, to - from + 1.6, { yaw: CASCADE, ghost: true, color: 0x3a7088 });
      const [bx, bz] = P(CASCADE, from + 0.4);
      b.light(bx, t.lo + 1.5, bz, 0x80c8e0, 0.7, 9);
    });
    for (const d of [26.8, 47.5]) { const lo = d < 40 ? 10 : 5, [x, z] = P(CASCADE, d); b.box('whitestone', x, lo, z, 5.6, 0.34, 2.6, { yaw: CASCADE, walk: true, color: 0xc8c2b2 }); }
    { const [x, z] = P(CASCADE - 0.008, T[0].r + 2.4); b.chest(x, z, 3, { hidden: true, y: 0.1 }); }
    b.lore(...P(CASCADE + 0.1, 68), 'Washerwomen\'s song', '"Wash your linen behind the falling cascade, where the terrace folk drop their silver spoons."');
    // canal crossings in the Mire
    for (const d of [73, 92]) b.bridge(P(CASCADE - 6.5 / d, d), P(CASCADE + 6.5 / d, d), { w: 3.4, mat: d < 80 ? 'stone' : 'plank', hump: 0.8 });

    // ================================================================ tier 1: merchants (east) and guilds (west)
    const merchant = (a: number, w: number, d: number, floors: number, use: 'home' | 'shop' | 'alchemist' | 'workshop' | 'smith', wc: number, rc: number, sign?: number) => {
      const [x, z] = P(a, 56);
      b.house({ x, z, yaw: a + Math.PI, w, d, floors, use, wall: use === 'smith' ? 'stone' : 'plaster', wallColor: wc, roof: a > 0 ? (floors > 2 ? 'hip' : 'gable') : 'gable', roofMat: a > 0 ? 'tile' : 'slate', roofColor: rc, sign });
    };
    merchant(0.3, 8, 7, 3, 'shop', 0xd8c8a4, 0x9a3c28, 0xd8a838);
    merchant(0.76, 7, 7, 2, 'home', 0xccb894, 0xa84830);
    merchant(1.25, 9, 7, 2, 'shop', 0xd4bc9a, 0x8a3424, 0x3a5a7a);
    merchant(2.0, 7, 7, 3, 'home', 0xc8b090, 0x9c4430);
    merchant(2.5, 8, 7, 2, 'home', 0xd0c0a0, 0x843020);
    merchant(-0.34, 8, 7, 2, 'smith', 0x8a8278, 0x44506a, 0x44464e);
    merchant(-0.82, 7, 7, 2, 'workshop', 0xa89878, 0x4a5262, 0x7a5a38);
    merchant(-1.68, 7, 7, 2, 'alchemist', 0x9a9484, 0x3c4a5e, 0x58c8b0);
    merchant(-2.4, 9, 7, 2, 'home', 0xa49c88, 0x465064);
    // infill between them
    for (const [a, w, fl] of [[0.54, 6, 2], [0.99, 6.5, 3], [1.42, 4, 2], [1.83, 5, 2], [2.26, 5.5, 2], [2.74, 6, 1], [-0.58, 6, 2], [-1.05, 5, 3], [-1.53, 4, 2], [-2.17, 5.5, 2], [-2.65, 6, 2]] as const) {
      const [x, z] = P(a, 56.2);
      shell(x, z, a + Math.PI, w, 6.4, fl, a > 0 ? { wall: 'plaster', col: b.rng.pick([0xd8cbaa, 0xc4a888, 0xbca080]), roof: fl > 2 ? 'hip' : 'gable', rm: 'tile', rc: b.rng.pick([0x9a3c28, 0x8a3020, 0xb05a34]), trim: 0x4a2c1c } : { wall: 'stone', col: b.rng.pick([0x9a948a, 0x8a847a, 0xa8a090]), roof: 'gable', rm: 'slate', rc: b.rng.pick([0x3e4a60, 0x505868]) });
    }
    { const [x, z] = P(2.86, 55); shell(x, z, 2.86 + Math.PI, 4.5, 7, 3, { wall: 'whitestone', col: 0xbab4a4, roof: 'hip', rm: 'slate', rc: 0x38425a }); }
    { const [x, z] = P(-2.9, 55); shell(x, z, -2.9 + Math.PI, 7, 7, 3, { wall: 'stone', col: 0x8a867c, roof: 'flat', rm: 'stone', rc: 0x7a766c }); }
    b.well(...P(-1.5, 47.5)); b.well(...P(0.55, 47.5));
    for (const a of [-2.7, -2.1, -1.12, -0.6, 0.55, 1.05, 2.15, 2.75]) b.lamp(...P(a, 50.6), a > 0 ? 0xffb060 : 0xffc890);
    b.stall(...P(0.53, 46.5), 0.53, 0x8a2a5a, 'cloth'); b.stall(...P(0.98, 46.5), 0.98, 0xb08a2a, 'potion');

    // ================================================================ the market, bell tower and shrine
    b.fountain(0, 76, 1.15);
    b.statue(0, 71, 3, 'marble', 0, 'orb');
    b.shrine(13, 87, 'Vael Auren, the Low Market');
    const st: [number, number, number, number, 'food' | 'cloth' | 'metal' | 'potion'][] = [[-13, 68.5, 0, 0x9a2a2a, 'food'], [-8.6, 68.5, 0.05, 0xc8942a, 'food'], [13, 68.5, -0.05, 0x2a5a7a, 'cloth'], [-15.5, 79, Math.PI / 2, 0x5a7a3a, 'food'], [-15.5, 85, Math.PI / 2 + 0.1, 0x7a3a6a, 'potion'], [15.5, 75, -Math.PI / 2, 0x9a4a22, 'metal'], [15.5, 81, -Math.PI / 2 - 0.08, 0x2a6a5a, 'cloth'], [-8, 87.5, Math.PI, 0xa83828, 'food'], [-2, 89, Math.PI + 0.06, 0xd8b050, 'metal']];
    for (const [x, z, y, c, g] of st) b.stall(x, z, y, c, g);
    b.cart(8, 85, 0.7, 'hay'); b.cart(-10, 73, -1.2, 'crates'); b.sacks(-13.5, 74); b.crate(17, 70, 0.9); b.barrel(17.8, 71.2); b.barrel(-19, 82); b.crate(10, 89, 0.7);
    for (const [x, z] of [[-18, 66], [18, 66], [-18, 90], [8, 92]] as const) b.lamp(x, z, 0xffb050, 3.2);
    // the Bell Tower of Hours
    b.tower(-23, 73, { r: 2.7, h: 22, mat: 'whitestone', color: 0xbfb8a6, square: true, top: 'none' });
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.box('whitestone', -23 + x * 2.3, 22, 73 + z * 2.3, 0.8, 4, 0.8, { color: 0xd0cab8, solid: false });
    b.part('cyl', 'gold', -23, 22.8, 73, 2.6, 2.2, 2.6, { solid: false }); b.dome('gold', -23, 25, 73, 1.3, 1, { solid: false });
    b.part('pyramid', 'tile', -23, 26, 73, 7.4, 8, 7.4, { color: 0x8a2a30, solid: false });
    for (const [x, z, y] of [[0, 2.75, 0], [2.75, 0, Math.PI / 2]] as const) { b.part('cyl', 'glow', -23 + x, 18.4, 73 + z, 2.8, 0.2, 2.8, { pitch: Math.PI / 2, yaw: y, night: true, color: 0xffe0a8, solid: false }); }
    b.light(-23, 24, 73, 0xffc060, 1.2, 16, { night: true });
    b.lore(-19.5, 75.5, 'The Bell of Hours', '"Cast to toll for fire, flood, and the death of kings." Its clapper has hung silent since the spire cracked, and no clerk will enter which of the three felled it.');
    b.npc(-4, 80, { name: 'Jory Tallow', role: 'merchant', shop: 'general', lines: ['Tallow candles, hemp rope, and fresh loaves baked before dawn!', 'Cheap Saltmere cloth, dear Saltmere spice, all off the same river barges depending how busy the harbor watch was.', 'Stay clear of unlicensed peddlers down in the Mire unless you\'re shopping for goods with the stamps filed off.', 'A horned clan drummer passed through the east gate at noon asking the crowd for day work.'] });
    b.npc(10, 74, { name: 'Crier Ambrose', role: 'guard', lines: ['By decree of the Seat, the war levy doubles at month end! Don\'t shoot the crier, I only read the parchment!', 'Missing: one brother of the Regent, last seen entering the east crypts. Reward posted in silver.', 'Travelers bound for Tollen\'s Rest: the road toll is under blockade, so carry copper coin and a stout staff.'] });
    b.spot('patrol', 0, 66); b.spot('patrol', 14, 92); b.spot('patrol', -14, 92); b.spot('patrol', 0, 16); b.spot('patrol', 70, 14); b.spot('patrol', -44, 44);
    // houses fronting the square
    b.house({ x: 26, z: 68, yaw: -Math.PI / 2 - 0.1, w: 8, d: 7, floors: 2, use: 'shop', wall: 'plaster', wallColor: 0xd6c4a0, roof: 'gable', roofMat: 'tile', sign: 0x8a2a5a });
    b.house({ x: -29, z: 85, yaw: Math.PI / 2, w: 12, d: 9, floors: 2, use: 'tavern', wall: 'plaster', wallColor: 0xc8ac80, roof: 'hip', roofMat: 'tile', roofColor: 0x7a3020, sign: 0xd8a838, lit: 0xffa848 });
    b.npc(-20.5, 85, { name: 'Marget of the Crowned Goose', role: 'innkeeper', lines: ['Dry straw pallets upstairs, sour ale downstairs, and hot mutton stew until the pot scrapes clean.', 'A traveler walked in last night dusted in grave gold and paid his tab in worn coins stamped with no king\'s face.', 'My cousin runs the seven storey coaching inn out at the crossroads, and spends half her life climbing wooden stairs.'] });
    shell(-24, 96.5, Math.PI, 8, 6, 2, { wall: 'plaster', col: 0xc0a880, roof: 'gable', rm: 'tile', rc: 0x93402a, trim: 0x46301e });
    shell(-10, 97, Math.PI + 0.1, 6, 5, 2, { wall: 'plaster', col: 0xd0bc96, roof: 'gable', rm: 'thatch', rc: 0x9a7a3c, trim: 0x3a2818 });

    // ================================================================ south-east: the pilgrims' inns
    const outer = (a: number, d: number, w: number, dp: number, fl: number, o: Parameters<typeof shell>[6]) => { const [x, z] = P(a, d); shell(x, z, a + Math.PI, w, dp, fl, o); };
    { const [x, z] = P(0.64, 83); b.house({ x, z, yaw: 0.64 + Math.PI, w: 13, d: 9, floors: 2, use: 'tavern', wall: 'whitestone', wallColor: 0xb8b0a0, roof: 'gable', roofMat: 'slate', roofColor: 0x6a3a3a, sign: 0xe0c860 }); }
    { const [x, z] = P(0.88, 85); b.house({ x, z, yaw: 0.88 + Math.PI, w: 9, d: 7, use: 'stable', wall: 'plank', roof: 'gable', roofMat: 'thatch', windows: false }); b.cart(...P(0.92, 76), 0.4, 'hay'); }
    for (const [a, d, w, fl] of [[0.46, 87, 6, 2], [1.04, 87, 5.5, 2], [1.4, 83, 7, 2], [0.5, 96, 7, 1], [0.76, 95, 6, 2], [1.02, 96, 6, 1], [1.4, 93, 6, 1]] as const) outer(a, d, w, 6, fl, { wall: 'plaster', col: b.rng.pick([0xc8b694, 0xb8a27e, 0xd4c4a0]), roof: b.rng.pick(['gable', 'hip'] as const), rm: b.rng.pick(['tile', 'thatch'] as const), rc: b.rng.pick([0x8a3a28, 0x947434, 0x7a4a30]), trim: 0x46301e });

    // ================================================================ north-east: tombs and the way down
    b.at(...P(2.12, 84), 2.12 + Math.PI, () => {
      b.building(6, 5, false, () => {
        b.box('darkstone', 0, -0.5, -2, 11, 7, 6, { color: 0x6a665e });
        b.part('gable', 'slate', 0, 6.5, -2, 12, 3.6, 7, { color: 0x2c3040, solid: false });
        b.part('arch', 'whitestone', 0, -0.2, 1.2, 6, 5.8, 1.2, { color: 0xbab4a0 });
        b.box('void' as MatName, 0, 0, 0.9, 4, 4.2, 0.3, { ghost: true, color: 0x050404 });
        for (const s of [-1, 1]) { b.pillar(s * 4.4, 2, 6, 0.5, 'whitestone'); b.cyl('gold', s * 4.4, 6, 2, 0.6, 0.3, { solid: false }); b.sphere('bone', s * 4.4, 6.75, 2, 0.45, { solid: false }); b.torch(s * 2.8, 2.2, 1.6, undefined, 0xffc040); }
        b.cone('gold', 0, 10, -2, 0.5, 1.8, { solid: false });
        b.box('gold', 0, 5.6, 1.55, 3.6, 0.5, 0.2, { ghost: true });
      });
      b.door(0, 2.2, 'catacombs', 'Descend into the Gilded Catacombs', Math.PI);
      b.arrive(0, 6.2, 'catacombs');
      b.lore(4.8, 4.5, 'Over the lintel', '"Give your dead to the deep stone and the deep stone will keep them." Chalked fresher underneath: "It is not keeping them."');
    });
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) { if ((row + i) % 7 === 3) continue; const a = 1.45 + i * 0.062 + (row % 2) * 0.03; if (Math.abs(a - 2.12) < 0.14 && row < 2) continue; const [x, z] = P(a, 78 + row * 7); b.grave(x, z, a + Math.PI); }
    for (const [a, d, s] of [[1.42, 96, 1], [1.7, 98, 0.8], [1.95, 96, 1.1], [2.35, 95, 0.9], [2.52, 82, 0.8], [1.37, 75, 0.7]] as const) b.tree(a > 2 ? 'willow' : 'cypress', ...P(a, d), s);
    outer(2.45, 90, 7, 6, 1, { wall: 'darkstone', col: 0x5e5a54, roof: 'gable', rm: 'slate', rc: 0x34384a });
    b.npc(...P(2.0, 73), { name: 'Brother Ossian', role: 'priest', color: 0x3a3440, lines: ['We gild the skulls of the faithful so they do not resent the dark, yet of late they grow restless in their niches.', 'Common folk enter by this northern stair, while the gilded houses keep a private descent further down.', 'Should you hear your own name spoken in the lower vaults, keep walking and make no answer.', 'A water bearer named Tam from the ford village collapsed down here. I returned his body to his kin, though the burial tithe stayed with the order.'], quest: 'Still the restless gold in the ossuaries below.' });
    b.lamp(...P(1.95, 72.5), 0xffc050);

    // ================================================================ north: garrison by the north gate
    { const [x, z] = P(2.72, 84); b.house({ x, z, yaw: 2.72 + Math.PI, w: 11, d: 9, floors: 2, use: 'barracks', beds: 10, wall: 'stone', frame: null, roof: 'flat', roofMat: 'stone', chimney: false }); b.banner(...P(2.64, 76), 0x8a2430, 6); }
    { const [x, z] = P(-2.62, 85); b.house({ x, z, yaw: -2.62 + Math.PI, w: 10, d: 8, use: 'store', wall: 'stone', roof: 'gable', roofMat: 'slate', frame: null }); }
    for (const [a, d, w, fl] of [[2.55, 93, 7, 1], [2.92, 90, 6, 2], [3.0, 76, 5, 1], [-3.0, 77, 5, 2], [-2.65, 97, 5, 1]] as const) outer(a, d, w, 6, fl, { wall: 'stone', col: b.rng.pick([0x8c887e, 0x9a9488]), roof: 'gable', rm: 'slate', rc: 0x424c62 });
    for (const a of [2.8, 2.86]) { const [x, z] = P(a, 77); b.box('wood', x, 0, z, 0.2, 1.6, 0.2); b.box('thatch', x, 1.0, z, 0.55, 0.8, 0.4, { solid: false }); b.box('wood', x, 1.4, z, 1.2, 0.12, 0.12, { solid: false }); }
    b.spot('guard', ...P(2.8, 74));

    // ================================================================ the Mire: slums leaning on the wall
    const slum = (a: number, d: number, w: number, dp: number, tilt: number) => {
      b.at(...P(a, d), a + Math.PI + tilt, () => {
        const h = b.rng.range(2.1, 3.1), c = b.rng.pick([0x6a5038, 0x5a4634, 0x76604a, 0x4e4438, 0x7a6a50]);
        b.box('plank', 0, -0.4, 0, w, h + 0.4, dp, { color: c });
        b.part('box', b.rng.chance(0.5) ? 'thatch' : 'plank', 0, h, 0, w + 0.7, 0.18, dp + 0.9, { pitch: b.rng.range(0.1, 0.26), roll: b.rng.range(-0.08, 0.08), color: b.rng.pick([0x7a6434, 0x5a4a38, 0x6a3a2a]), solid: false });
        b.box('darkwood', b.rng.range(-0.8, 0.8), 0, dp / 2, 1, 1.8, 0.1, { ghost: true, color: 0x241a12 });
        if (b.rng.chance(0.6)) b.box('glow', w * 0.3, 1.1, dp / 2, 0.45, 0.5, 0.1, { night: true, ghost: true, color: 0xff9038 });
        if (b.rng.chance(0.5)) b.box('plank', -w * 0.15, h, -0.5, w * 0.55, 1.6, dp * 0.5, { color: shade(c, 1.15), solid: false });
        if (b.rng.chance(0.4)) b.cloth(w / 2 + 0.4, 0.6, dp / 2 - 0.4, 0.9, 1.5, b.rng.pick([0x8a8070, 0x6a5a6a, 0x7a4a3a]), { yaw: 0.3 });
      });
    };
    for (const [a, d, w, dp] of [
      [-1.1, 78, 4.5, 4], [-1.17, 88, 5, 4], [-1.08, 96, 4, 3.5], [-1.29, 79, 4, 4.5], [-1.36, 95, 5.5, 4], [-1.46, 76, 5, 4], [-1.5, 87, 3.5, 4], [-1.57, 96, 4.5, 3.5], [-1.66, 79, 4, 4], [-1.72, 89, 5, 4.5], [-1.77, 97, 3.5, 3],
      [-2.16, 77, 4.5, 4], [-2.13, 88, 4, 3.5], [-2.2, 97, 5, 3.5], [-2.3, 82, 5, 4], [-2.36, 93, 4, 4], [-2.45, 76, 4, 3.5], [-2.49, 87, 4.5, 4], [-2.52, 98, 3.5, 3], [-1.4, 66.5, 3, 2.6], [-2.2, 66.5, 3.4, 2.6], [-2.38, 66.6, 3, 2.4],
    ] as const) slum(a, d, w, dp, b.rng.range(-0.4, 0.4));
    // washing lines and fires
    for (const [a0, d0, a1, d1] of [[-1.29, 80, -1.46, 77], [-1.66, 80, -1.72, 88], [-2.16, 78, -2.3, 81], [-2.36, 92, -2.49, 87]] as const) {
      const p = P(a0, d0), q = P(a1, d1);
      b.beam('rope', [p[0], 3.4, p[1]], [q[0], 3.4, q[1]], 0.06);
      for (let i = 1; i < 5; i++) b.cloth(p[0] + ((q[0] - p[0]) * i) / 5, 2.3, p[1] + ((q[1] - p[1]) * i) / 5, 0.8, 1.05, b.rng.pick([0xb8ac94, 0x8a3a30, 0x4a5a6a, 0x9a8a5a]), { yaw: Math.atan2(q[0] - p[0], q[1] - p[1]) + Math.PI / 2 });
    }
    b.campfire(...P(-1.38, 84)); b.campfire(...P(-2.28, 72));
    b.well(...P(-1.6, 71));
    for (const [a, d] of [[-1.22, 72], [-1.52, 92], [-2.1, 94], [-2.42, 70], [-1.82, 74]] as const) { b.barrel(...P(a, d)); b.sacks(...P(a + 0.03, d + 1)); }
    { const [x, z] = P(-1.22, 93); b.house({ x, z, yaw: -1.22 + Math.PI, w: 8, d: 7, use: 'tavern', wall: 'plank', wallColor: 0x6a5238, roof: 'gable', roofMat: 'thatch', roofColor: 0x6a5830, sign: 0x3a5a4a, lit: 0xd8a050 }); }
    { const [x, z] = P(-2.33, 71.5); b.house({ x, z, yaw: -2.33 + Math.PI + 0.2, w: 6, d: 5, wall: 'plank', roof: 'gable', roofMat: 'thatch' }); }
    { const [x, z] = P(-1.57, 82); b.house({ x, z, yaw: -1.57 + Math.PI - 0.2, w: 6, d: 5.5, use: 'alchemist', wall: 'plank', wallColor: 0x4a4038, roof: 'gable', roofMat: 'thatch', lit: 0x68d8a0, sign: 0x78b848 }); }
    b.npc(...P(-1.57, 77), { name: 'Vesper', role: 'alchemist', race: 'fenling', shop: 'black', lines: ['Keep my doorway out of your notes when you speak to the street watch.', 'Tomb gold spends cleanly in the market until the coins start humming inside your purse at night.', 'Out in a cove southeast of Saltmere the smugglers moor ships roofed like cottages. Mention my name to nobody if you wade in.', 'The Mire washerwomen know exactly what washes down behind the western cascade.'] });
    b.npc(...P(-1.3, 72.5), { name: 'Bram Onehand', role: 'porter', lines: ['Lost my left hand at the border war, and the quartermaster kept it with the rest of the kit.', 'White marble terraces up top, ankle deep Mire mud down here, and the same drain water runs straight through both.', 'Ushkar agents were snooping round these alleys last month, marking down names of folk nobody would miss.'], quest: 'Find the children the chain men took from the Mire.' });
    b.lair(...P(-2.55, 92), 'rat', 3, { level: 2 });
    b.chest(...P(-2.56, 94), 1, { hidden: true });
    b.spot('patrol', ...P(-1.3, 70)); b.spot('patrol', ...P(-2.3, 75));

    // ================================================================ south-west: the crafts
    { const [x, z] = P(-0.55, 82); b.house({ x, z, yaw: -0.55 + Math.PI, w: 9, d: 7, use: 'smith', wall: 'stone', wallColor: 0x827a70, roof: 'gable', roofMat: 'slate', sign: 0x8b9099 }); b.brazier(...P(-0.62, 75.5), 0.9); b.barrel(...P(-0.5, 76)); }
    for (const [a, d, w, fl] of [[-0.42, 91, 6, 2], [-0.66, 92, 7, 1], [-0.72, 80, 5.5, 2], [-1.02, 85, 5, 2], [-0.46, 100, 5, 1], [-1.04, 74, 4.5, 2]] as const) outer(a, d, w, 6, fl, { wall: 'plaster', col: b.rng.pick([0xac9878, 0x9a8a6c, 0xb8a484]), roof: 'gable', rm: b.rng.pick(['thatch', 'slate'] as const), rc: b.rng.pick([0x8a6c38, 0x4a5466, 0x7a5030]), trim: 0x3e2a1c });
    b.stall(...P(-0.66, 72), -0.66 + Math.PI, 0x6a4a2a, 'metal');
    b.npc(...P(-0.5, 74), { name: 'Dagna Coalbraid', role: 'smith', race: 'durn', shop: 'smith', weapon: 'hammer', lines: ['Capital steel, folded twice at the anvil and taxed six times at the gate.', 'My kin in the northern holds tend a great hearth fire that hasn\'t died in nine hundred years.', 'Crown clerks order halberds while slavers try ordering leg irons. I hammer out the spears and snap the chain links in two.'] });

    const Wc = (a: number): Pt => [Math.sin(a) * 102, -6 + Math.cos(a) * 102];
    // ================================================================ lanterns: hundreds of small lives, few real lights
    const lantern = (x: number, z: number, color = 0xffb050, h = 2.2) => {
      const y = b.g(x, z);
      b.box('wood', x, y, z, 0.1, h, 0.1, { solid: false, color: 0x2e2620 });
      b.box('glow', x, y + h, z, 0.34, 0.42, 0.34, { night: true, color, solid: false });
    };
    for (let i = 0; i < 26; i++) { const a = -Math.PI + i * 0.242 + 0.06; if (Math.abs(a) > 0.12 && Math.abs(a - CASCADE) > 0.1) lantern(...P(a, 49.6), 0xffb860); }
    for (let i = 0; i < 16; i++) { const a = -Math.PI + i * 0.393 + 0.2; if (Math.abs(a - CASCADE) > 0.16) lantern(...P(a, 27.2), 0xc8e0ff, 2.6); }
    for (let i = 0; i < 34; i++) { const a = -Math.PI + i * 0.185; if (Math.abs(a) > 0.28 && !(a > -2.6 && a < -1.05)) lantern(...P(a, 69), 0xffa840); }
    for (let i = 0; i < 10; i++) { const a = -2.55 + i * 0.16; if (Math.abs(a - CASCADE) > 0.1) lantern(...P(a, 71 + (i % 3) * 9), 0xff7838, 1.8); }
    for (let i = 0; i < 40; i++) { const a = -Math.PI + i * 0.157 + 0.05, [x, z] = Wc(a); if (Math.hypot(x - GATES.s[0], z - GATES.s[1]) > 10 && Math.hypot(x - GATES.e[0], z - GATES.e[1]) > 9 && Math.hypot(x - GATES.w[0], z - GATES.w[1]) > 9 && Math.hypot(x - GATES.n[0], z - GATES.n[1]) > 9 && Math.abs(a - Math.atan2(CANAL[2][0] - 3, CANAL[2][1] + 8)) > 0.1) b.box('glow', x * 0.985, b.g(x, z) + 7.4, -6 + (z + 6) * 0.985, 0.4, 0.55, 0.4, { night: true, color: 0xffa040, solid: false }); }
    // strings of festival lamps over the market
    for (const z of [69, 90]) {
      b.beam('rope', [-18, 4.6, z], [18, 4.6, z], 0.05);
      for (const s of [-1, 1]) b.box('wood', s * 18, 0, z, 0.2, 4.7, 0.2);
      for (let i = 1; i < 12; i++) b.box('glow', -18 + i * 3, 4.05 - Math.sin((i / 12) * Math.PI) * 0.5, z, 0.3, 0.45, 0.3, { glow: true, color: [0xffb040, 0xff6838, 0xffd880][i % 3], solid: false });
    }
    b.brazier(-8, 70.5, 0.8); b.brazier(8, 82, 0.8);
    // more of the Mire: lean-tos, woodpiles, a gibbet of old boots
    for (const [a, d, w, dp] of [[-1.24, 97, 4, 3], [-1.44, 91, 3, 3], [-1.62, 72.5, 3.6, 3], [-1.68, 98, 4, 3], [-2.14, 98.5, 3.5, 3], [-2.27, 89, 3, 3.4], [-2.42, 96, 3, 3], [-1.33, 87, 3.4, 3], [-2.24, 76, 3, 2.6], [-1.82, 84, 3, 3]] as const) slum(a, d, w, dp, b.rng.range(-0.7, 0.7));
    for (let i = 0; i < 46; i++) {
      const a = b.rng.range(-2.55, -1.1), d = b.rng.range(69, 98);
      if (Math.abs(a - CASCADE) < 0.1) continue;
      const [x, z] = P(a, d), y = b.g(x, z), k = b.rng.int(0, 2);
      if (k === 0) b.box('plank', x, y - 0.03, z, b.rng.range(1.5, 3), 0.1, 0.8, { yaw: b.rng.range(0, 3), ghost: true, color: 0x57422c });
      else if (k === 1) b.crate(x, z, b.rng.range(0.4, 0.8));
      else b.box('wood', x, y, z, 1.3, 0.55, 0.6, { yaw: b.rng.range(0, 3), color: 0x4a3626 });
    }

    // ================================================================ walls, gates, water gate
    const wa = [GATES.s, GATES.e, GATES.n, GATES.w].map(([x, z]) => Math.atan2(x, z + 6));
    const cascadeA = Math.atan2(CANAL[2][0] - 3, CANAL[2][1] + 8);
    const holes = [...wa.map((a) => [a, 0.078]), [cascadeA, 0.045]].sort((p, q) => p[0] - q[0]);
    for (let i = 0; i < holes.length; i++) {
      const a0 = holes[i][0] + holes[i][1], h1 = holes[(i + 1) % holes.length], a1 = h1[0] - h1[1] + (i === holes.length - 1 ? Math.PI * 2 : 0);
      const n = Math.max(1, Math.ceil((a1 - a0) / 0.42)), pts: Pt[] = [];
      for (let k = 0; k <= n; k++) pts.push(Wc(a0 + ((a1 - a0) * k) / n));
      b.wall(pts, { h: 8.5, t: 2.6, mat: 'whitestone', color: WALL });
      for (let k = 1; k < n; k++) b.tower(pts[k][0], pts[k][1], { r: 3, h: 12.5, mat: 'whitestone', color: mix(WALL, 0x8a867a, 0.35), top: 'cone', roofMat: 'slate', roofColor: 0x34456a, flag: k % 2 ? 0x8a2430 : undefined, windows: k % 2 === 0 });
    }
    for (const [k, [x, z]] of Object.entries(GATES)) {
      const yaw = Math.atan2(x, z + 6);
      b.gate(x, z, yaw, { w: k === 's' ? 7 : 5.5, h: k === 's' ? 11 : 9, mat: 'whitestone', color: 0xd0cab8, banner: 0x8a2430, top: 'cone', roofMat: 'slate', roofColor: 0x34456a });
    }
    b.npc(GATES.s[0] - 4, GATES.s[1] - 6, { name: 'Gate Captain Harrow', role: 'guard', weapon: 'sword', lines: ['State your business at the gate, then drop the cover story and give the true one.', 'The south road leads straight to the ford, then down to the salt flats and the sea.', 'After midnight those pale shapes from the bone orchard walk right up to the north portcullis and stand waiting for the bars to lift.'] });
    // water gate over the canal
    { const [x, z] = Wc(cascadeA); b.part('arch', 'whitestone', x, -2, z, 11, 10.5, 2.8, { yaw: cascadeA, color: WALL }); for (let i = -2; i <= 2; i++) b.box('rust', x + Math.cos(cascadeA) * i * 1.4, -1.8, z - Math.sin(cascadeA) * i * 1.4, 0.16, i === 1 ? 2 : 5, 0.16, { solid: false }); }

    // ================================================================ outside the walls
    b.crops(-24, 114, 28, 12, 0.1, 'cabbage'); b.crops(72, 84, 20, 12, -0.7, 'pumpkin');
    b.spot('work', -12, 112, { job: 'farmer' }); b.spot('work', 112, -14, { job: 'farmer' }); b.spot('work', 72, 80, { job: 'farmer' }); b.spot('work', -34, 116, { job: 'farmer' });
    b.windmill(108, 62, -1.9, 0.9);
    for (const [k, x, z, s] of [['oak', -52, 108, 1.2], ['oak', 4, 120, 1], ['maple', 62, 104, 1.1], ['birch', 88, 66, 1], ['oak', 118, 6, 1.1], ['maple', 110, -52, 1], ['oak', 74, -96, 1.2], ['birch', -92, -80, 1], ['willow', -116, -36, 1.1], ['willow', -110, -68, 1], ['oak', -112, 40, 1.2], ['maple', -86, 92, 1]] as const) b.tree(k, x, z, s);
    b.grove(['oak', 'birch', 'bush'], 46, -116, 8, 9, 0.7, 1.1);
    b.grove(['oak', 'maple', 'bush'], -66, 100, 9, 9, 0.7, 1.1);
  },
});
