// Every dangerous move says so before it lands: a ring on the ground, a line from a bow, a lane ahead of a charge, a
// glint on a blade. Drawn from what each body is doing right now, so a stagger or a death takes the warning with it.
import { TAU, sat } from '../core/math';
import type { Actor } from '../sim/actor';
import { WARN, waveR } from '../sim/roles';
import type { Game } from './game';

const N = 22;

export function telegraphs(g: Game) {
  const R = g.R, W = g.realm, p = g.player;
  const y = (x: number, z: number, h: number) => W.floor(x, z, h + 0.6) + 0.07;
  /** the edge shows where, the inner ring closes on it as the moment comes */
  const disc = (x: number, z: number, h: number, r: number, k: number, color: number) => {
    for (const [rad, w, al] of [[r, 0.16, 0.85], [r * sat(k), 0.34, 0.3 + 0.55 * sat(k)]] as const) {
      if (rad < 0.15) continue; const pts: number[][] = [];
      for (let i = 0; i <= N; i++) { const a = (i / N) * TAU, c = Math.cos(a), s = Math.sin(a), x0 = x + c * (rad - w), z0 = z + s * (rad - w), x1 = x + c * rad, z1 = z + s * rad; pts.push([x0, y(x0, z0, h), z0, x1, y(x1, z1, h), z1, al]); }
      R.ribbons.strip(0, pts, color, 1.05);
    }
  };
  const line = (ax: number, az: number, ah: number, bx: number, bz: number, bh: number, half: number, color: number, al: number, dash: boolean) => {
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * half, nz = (dx / l) * half, n = Math.max(2, Math.ceil(l / 1.5)), pts: number[][] = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = ax + dx * t, z = az + dz * t, h = ah + (bh - ah) * t; pts.push([x + nx, h, z + nz, x - nx, h, z - nz, al]); }
    R.ribbons.strip(dash ? 1 : 0, pts, color, 1.5, 0.5);
  };
  /** a four pointed spark where the weapon is */
  const glint = (a: Actor, k: number) => {
    const [x, h, z] = a.tip, s = 0.34 * Math.sin(k * Math.PI), c = R.right;
    R.ribbons.strip(0, [[x - c.x * s, h, z - c.z * s, x - c.x * s, h, z - c.z * s, 0], [x, h + 0.05, z, x, h - 0.05, z, 1], [x + c.x * s, h, z + c.z * s, x + c.x * s, h, z + c.z * s, 0]], 0xfff0c0, 2);
    R.ribbons.strip(0, [[x, h - s, z, x, h - s, z, 0], [x - c.x * 0.05, h, z - c.z * 0.05, x + c.x * 0.05, h, z + c.z * 0.05, 1], [x, h + s, z, x, h + s, z, 0]], 0xfff0c0, 2);
  };
  for (const a of g.active) {
    if (!a.alive || a === p || a.downed || Math.abs(a.x - p.x) > 28 || Math.abs(a.z - p.z) > 28) continue;
    if (a.special) {
      if (a.special === 'charge' && a.act < WARN.charge) { const k = a.act / WARN.charge, s = Math.sin(a.yaw), c = Math.cos(a.yaw), L = 2 + 9 * sat(k * 1.6), bx = a.x + s * L, bz = a.z + c * L; line(a.x, a.z, y(a.x, a.z, a.y), bx, bz, y(bx, bz, a.y), a.radius + 0.35, 0xff5a30, 0.16 + 0.4 * k, false); }
      else if (a.special === 'hex' && a.aim) disc(a.aim[0], a.aim[2], a.aim[1], WARN.hexR, a.act / WARN.hex, 0x8a3ae0);
      else if (a.special === 'wave') disc(a.x, a.z, a.y, waveR(a), a.act / WARN.wave, 0xff5a1e);
      continue;
    }
    if (a.anim === 'bow' && a.aim && !a.hitDone && a.target === p) { const [x, h, z] = a.aim; line(a.x, a.z, a.y + a.height * 0.7, x, z, h, a.sighted ? 0.05 : 0.025, a.sighted ? 0xff4a30 : 0xe8d0a0, a.sighted ? 0.85 : 0.4, !a.sighted); continue; }
    if (a.anim === 'attack' && !a.hitDone && a.at < 0.43) {
      const s = a.sp;
      // the same spot Combat.monsterHit will bring the weight down on
      if (s.smash && (a.swing === 2 || s.body === 'wyrm') && !a.mind) { const reach = s.human ? 2.2 : s.reach * (a.look.scale / (s.scale || 1)), x = a.x + Math.sin(a.yaw) * reach * 0.8, z = a.z + Math.cos(a.yaw) * reach * 0.8; disc(x, z, a.y, 1.5 + reach * 0.42, a.at / 0.43, 0xff5a1e); }
      else if (a.target === p && a.at > 0.06) glint(a, (a.at - 0.06) / 0.37);
    }
  }
}
