// Numbers for everything with legs and no house. Twenty-five square regions, each with things that eat grass and things that eat those.
// Nobody sees these move; the herds you meet are drawn from them, and what happens to the herds goes back into them.
import { clamp, hypot2, Rng } from '../core/math';
import type { Game } from '../game/game';
import type { Settlement } from '../sim/society';

export const N = 5, SPAN = 2048 / N;
export type Biome = 'plains' | 'forest' | 'mountain' | 'snow' | 'desert' | 'swamp' | 'ash' | 'coast' | 'sea';
const CAP: Record<Biome, number> = { plains: 60, forest: 50, mountain: 26, snow: 10, desert: 8, swamp: 16, ash: 4, coast: 22, sea: 0 };
export interface Region { i: number; x: number; z: number; b: Biome; g: number; w: number; /** how much of it is black, 0..1 */ burn: number; hush: number; bit: number }

export function biome(x: number, z: number): Biome {
  if (z < -660) return 'snow'; if (x > 420 && z < -470) return 'ash'; if (z < -470) return 'mountain'; if (x > 520 && z < 480) return 'desert';
  if (x < -420 && z > 300) return 'swamp'; if (x < -400 && z < 200) return 'forest'; if (z > 700) return 'coast'; return 'plains';
}

export class Ecology {
  R: Region[] = [];
  private r = new Rng('wild-numbers');
  constructor(private g: Game) {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -1024 + (i + 0.5) * SPAN, z = -1024 + (j + 0.5) * SPAN; let land = 0; for (const [dx, dz] of [[0, 0], [-130, -130], [130, -130], [-130, 130], [130, 130]]) if (g.over.h(x + dx, z + dz) > 0.4) land++;
      const b = land < 2 ? 'sea' : biome(x, z), c = CAP[b]; this.R.push({ i: j * N + i, x, z, b, g: Math.round(c * 0.7), w: c > 8 ? Math.max(2, Math.round(c / 11)) : c ? 1 : 0, burn: 0, hush: 0, bit: 0 });
    }
  }
  at(x: number, z: number): Region { const i = clamp(Math.floor((x + 1024) / SPAN), 0, N - 1), j = clamp(Math.floor((z + 1024) / SPAN), 0, N - 1); return this.R[j * N + i]; }
  cap(r: Region) { return CAP[r.b] * (1 - r.burn * 0.8); }
  hungry(r: Region) { return r.w >= 2.5 && r.g < r.w * 6; }
  /** fire, or an army walking through */
  scorch(x: number, z: number, v: number) { const r = this.at(x, z); r.burn = clamp(r.burn + v, 0, 1); r.g *= 1 - v * 0.6; r.w *= 1 - v * 0.2; }
  hunted(x: number, z: number, what: 'g' | 'w', n = 1) { const r = this.at(x, z); r[what] = Math.max(0, r[what] - n); }

  /** called for a fifth of the map each hour, so a whole pass is five hours and each call is nothing */
  private turn = 0;
  hour(season: number) {
    const k = [1.6, 1.1, 0.8, -0.35][season] * 5;
    for (let n = this.turn++ % N; n < this.R.length; n += N) {
      const r = this.R[n], c = this.cap(r); if (!CAP[r.b]) continue;
      const kill = r.w * 0.012 * 5 * (r.g / (r.g + 8));
      r.g = clamp(r.g + (k > 0 ? 0.0045 * k * Math.max(2, r.g) * (1 - r.g / Math.max(1, c)) : 0.0012 * k * r.g) - kill, 1, CAP[r.b] * 1.15);
      const food = r.g / (r.w * 8 + 4); r.w = clamp(r.w + 0.004 * 5 * r.w * clamp(food - 0.9, -0.5, 0.8), 0.4, CAP[r.b] / 6 + 1);
      r.burn = Math.max(0, r.burn - (season === 0 ? 0.02 : 0.008));
    }
  }
  /** they move: out of snow, out of smoke, toward grass */
  day(season: number) {
    const order = this.r.shuffle(this.R.filter((q) => CAP[q.b]));
    for (const r of order) {
      const i = r.i % N, j = Math.floor(r.i / N), near = [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].filter(([a, b]) => a >= 0 && a < N && b >= 0 && b < N).map(([a, b]) => this.R[b * N + a]).filter((q) => CAP[q.b]);
      const room = (q: Region) => (this.cap(q) - q.g) / Math.max(8, this.cap(q)) - q.w * 0.01 + (season === 3 && q.z > r.z ? 0.5 : 0) + (season === 0 && q.z < r.z ? 0.2 : 0);
      const to = near.sort((p, q) => room(q) - room(p))[0]; if (!to || room(to) <= room(r) + 0.05) continue;
      const m = r.g * (season === 3 && r.b === 'snow' ? 0.18 : 0.05); r.g -= m; to.g += m;
      if (this.hungry(r) && to.g > r.g) { const w = r.w * 0.15; r.w -= w; to.w += w; }
    }
  }
  /** the town nearest a region that a pack there would bother walking to */
  prey(r: Region): Settlement | null { let best: Settlement | null = null, d = SPAN * 0.8; for (const s of this.g.soc.settlements.values()) { if (s.ruined || !s.people.length) continue; const q = hypot2(s.x - r.x, s.z - r.z) + s.people.length * 3; if (q < d) { d = q; best = s; } } return best; }
  /** hunters go out. What they bring back is food; what they take is gone from the hills */
  towns() { for (const s of this.g.soc.settlements.values()) { if (s.ruined || !s.people.length) continue; const r = this.at(s.x, s.z); if (!CAP[r.b]) continue; const take = Math.min(r.g * 0.025, 0.2 + s.people.length * 0.025) * (r.g / Math.max(1, CAP[r.b])); r.g = Math.max(1, r.g - take); s.store.food += take * 2; } }
  save() { return this.R.map((r) => [Math.round(r.g * 10) / 10, Math.round(r.w * 10) / 10, Math.round(r.burn * 100) / 100, r.hush, r.bit]); }
  load(d: number[][] | undefined) { d?.forEach((v, i) => { const r = this.R[i]; if (r) [r.g, r.w, r.burn, r.hush, r.bit] = v; }); }
}
