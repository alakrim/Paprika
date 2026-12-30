import * as THREE from 'three';
import { clamp, lerp, sat, smooth, TAU } from '../core/math';
import type { RealmMood } from '../world/realm';
import type { Env } from './renderer';

type V = [number, number, number];
const L3 = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
// key frames through the day: hour, sun/moon light, sky ambient, ground ambient, fog, forward-scatter
const K: [number, V, V, V, V, V][] = [
  [0,    [0.16, 0.21, 0.34], [0.085, 0.115, 0.19], [0.03, 0.035, 0.055], [0.010, 0.014, 0.026], [0.02, 0.03, 0.06]],
  [4.8,  [0.15, 0.19, 0.31], [0.09, 0.115, 0.19], [0.035, 0.035, 0.055], [0.014, 0.018, 0.032], [0.05, 0.04, 0.07]],
  [6.2,  [1.15, 0.52, 0.24], [0.19, 0.19, 0.28], [0.10, 0.075, 0.07], [0.085, 0.070, 0.085], [0.62, 0.25, 0.12]],
  [8,    [1.35, 0.95, 0.58], [0.24, 0.29, 0.38], [0.13, 0.11, 0.09], [0.080, 0.095, 0.115], [0.34, 0.20, 0.11]],
  [12.5, [1.30, 1.16, 0.94], [0.27, 0.34, 0.44], [0.15, 0.14, 0.11], [0.085, 0.11, 0.135], [0.12, 0.11, 0.09]],
  [16.5, [1.38, 0.98, 0.58], [0.24, 0.28, 0.38], [0.14, 0.11, 0.09], [0.085, 0.092, 0.11], [0.32, 0.19, 0.10]],
  [18.6, [1.25, 0.44, 0.17], [0.20, 0.17, 0.27], [0.10, 0.065, 0.065], [0.085, 0.058, 0.075], [0.75, 0.23, 0.09]],
  [20,   [0.17, 0.18, 0.32], [0.10, 0.115, 0.21], [0.04, 0.035, 0.055], [0.022, 0.022, 0.042], [0.09, 0.05, 0.08]],
  [24,   [0.16, 0.21, 0.34], [0.085, 0.115, 0.19], [0.03, 0.035, 0.055], [0.010, 0.014, 0.026], [0.02, 0.03, 0.06]],
];

export interface Weather { cloud: number; rain: number; wind: number; dir: number; wet: number; fog: number; kind: number }

export function computeEnv(env: Env | null, hour: number, w: Weather, mood: RealmMood, interior: boolean, tint: { ash: number; snow: number; swamp: number; desert: number }): Env {
  const e = env ?? { sunDir: new THREE.Vector3(), sunCol: new THREE.Vector3(), moonDir: new THREE.Vector3(), ambSky: new THREE.Vector3(), ambGround: new THREE.Vector3(), fog: new THREE.Vector4(), fogSun: new THREE.Vector3(), night: 0, stars: 0, wet: 0, rain: 0, precip: 0, wind: new THREE.Vector3(), shadow: true };
  e.wind.set(Math.cos(w.dir), Math.sin(w.dir), w.wind);
  if (interior) {
    const a = mood.ambient, k = mood.ambientPower; const c: V = [((a >> 16) & 255) / 255, ((a >> 8) & 255) / 255, (a & 255) / 255];
    e.ambSky.set(c[0] * k, c[1] * k, c[2] * k); e.ambGround.set(c[0] * k * 0.5, c[1] * k * 0.5, c[2] * k * 0.5); e.sunCol.set(0, 0, 0); e.sunDir.set(0.3, 0.9, 0.2).normalize(); e.moonDir.set(0, -1, 0);
    const f = mood.fog; e.fog.set(((f >> 16) & 255) / 255, ((f >> 8) & 255) / 255, (f & 255) / 255, mood.fogDensity); e.fogSun.set(0, 0, 0); e.night = 1; e.stars = 0; e.wet = 0.35; e.rain = 0; e.precip = 0; e.shadow = false; e.wind.z = 0.08; return e;
  }
  let i = 0; while (i < K.length - 2 && K[i + 1][0] <= hour) i++;
  const a = K[i], b = K[i + 1], t = smooth(0, 1, (hour - a[0]) / (b[0] - a[0]));
  let sun = L3(a[1], b[1], t), sky = L3(a[2], b[2], t), gr = L3(a[3], b[3], t), fog = L3(a[4], b[4], t), fs = L3(a[5], b[5], t);
  const c = w.cloud; const day = smooth(5, 7.5, hour) * (1 - smooth(18.2, 20, hour));
  sun = sun.map((v) => v * (1 - 0.82 * c)) as V; const g = (sky[0] + sky[1] + sky[2]) / 3; sky = L3(sky, [g * 1.05, g * 1.1, g * 1.2], c * 0.7); fs = fs.map((v) => v * (1 - c)) as V; fog = L3(fog, [g * 0.33, g * 0.36, g * 0.4], c * 0.6);
  if (tint.ash > 0) { fog = L3(fog, [0.075, 0.035, 0.026], tint.ash * 0.75); sun = L3(sun, [sun[0] * 0.8, sun[1] * 0.45, sun[2] * 0.34], tint.ash); sky = L3(sky, [sky[0] * 1.1, sky[1] * 0.72, sky[2] * 0.62], tint.ash); }
  if (tint.swamp > 0) fog = L3(fog, [0.035 + day * 0.03, 0.055 + day * 0.04, 0.045 + day * 0.03], tint.swamp * 0.7);
  if (tint.snow > 0) fog = L3(fog, [0.05 + day * 0.1, 0.06 + day * 0.12, 0.085 + day * 0.14], tint.snow * 0.6);
  if (tint.desert > 0) fog = L3(fog, [0.06 + day * 0.12, 0.04 + day * 0.075, 0.035 + day * 0.04], tint.desert * 0.6);
  // sun arc; the light switches to the moon when the sun is down
  const sa = ((hour - 6) / 12.6) * Math.PI, sd = new THREE.Vector3(Math.cos(sa) * 0.85, Math.max(Math.sin(sa), -1), 0.42).normalize();
  const ma = ((((hour + 24 - 18.6) % 24)) / 11.8) * Math.PI; e.moonDir.set(-Math.cos(ma) * 0.75, Math.max(0.12, Math.sin(ma) * 0.8), -0.62).normalize();
  const isDay = hour > 5.3 && hour < 19.2;
  if (isDay) { sd.y = Math.max(sd.y, 0.2); e.sunDir.copy(sd).normalize(); } else e.sunDir.set(-Math.cos(ma) * 0.55, 0.75, -0.4).normalize();
  const edge = isDay ? sat((hour - 5.3) / 0.5) * sat((19.2 - hour) / 0.5) : sat((hour < 12 ? 5.3 - hour : hour - 19.2) / 0.5); sun = sun.map((v) => v * edge) as V;
  e.sunCol.set(...sun).multiplyScalar(1.45); e.ambSky.set(...sky); e.ambGround.set(...gr);
  e.fog.set(...fog, clamp(mood.fogDensity * (1 + w.fog * 3.5 + w.rain * 1.2 + tint.swamp * 1.6 + tint.ash * 0.7 + (1 - day) * 0.35), 0, 0.05)); e.fogSun.set(...fs);
  e.night = 1 - day; e.stars = smooth(19.3, 21, hour) + (1 - smooth(4, 5.4, hour)); e.stars *= 1 - c * 0.8; e.wet = w.wet; e.shadow = edge * (1 - c) > 0.08;
  e.precip = tint.ash > 0.4 ? 2 : tint.snow > 0.5 ? 1 : 0; e.rain = e.precip === 2 ? 0.22 : e.precip === 1 ? Math.max(0.12, w.rain) : w.rain;
  return e;
}
void TAU;
