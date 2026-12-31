// The sockets. A whole piece of the world (the schools, the wilds, the works) plugs in here and nowhere else, so that
// it can grow in its own folder without everybody editing the same three files.
import type { Actor } from '../sim/actor';
import type { Quest } from './hero';
import type { Party } from '../sim/society';

/** what a talk option does: a string is what they answer, nothing closes the window */
export type Reply = string | void;
export interface Option { text: string; act: () => Reply }
export interface Mark { x: number; z: number; ch: string; color: number; name?: string; /** only on the big map */ big?: boolean }
export type Put = (x: number, y: number, z: number, d: number, label: string, act: () => void, sub?: string) => void;
export interface Page { id: string; name: string; draw: (w: HTMLElement) => void }

export interface Part {
  /** its key in the save file. Never change it */
  id: string;
  /** a brand new world has just been filled with people */
  settle?(): void;
  /** after settle() on a new world, after load() on an old one (load gets null when the save is older than this part) */
  begin?(): void;
  /** every frame while playing. Keep it under a tenth of a millisecond on average */
  update?(dt: number): void;
  /** once per game hour, also while time is skipped and in tools/years.mjs, where nothing is drawn: use no renderer here */
  hour?(): void;
  day?(): void;
  /** plain data, small: the whole save has to fit in a phone's browser storage */
  save?(): unknown; load?(d: any): void;
  /** more things to say to somebody */
  talk?(a: Actor): Option[];
  /** things to put a hand on near the player: call put for each, nearest wins */
  prompts?(put: Put): void;
  marks?(): Mark[];
  /** extra leaves in the Chronicle */
  pages?: Page[];
  /** the player used a power the combat code does not know. True if it was ours */
  cast?(id: string, rank: number, aim: Actor | null): boolean;
  /** somebody with arts of their own, in a fight. True if they did something with this moment */
  fight?(a: Actor, t: Actor, dt: number): boolean;
  /** a party of kind 'road' whose `part` is our id has come to the end of its route: turn it round, send it on (new route, i = 0, t = 0) or end it. Called about once a second until you do. near: the player can see it */
  arrived?(p: Party, members: Actor[], near: boolean): void;
  /** somebody or something died, by any hand or none */
  death?(a: Actor, killer: Actor | null): void;
  /** the player finished a quest of kind 'part' whose `part` is our id, and came back to the giver */
  turned?(q: Quest, giver: Actor): void;
  /** the player spoke to somebody: a line that comes before anything else they would say */
  met?(a: Actor): string | null;
}

export class Parts {
  list: Part[] = [];
  add(p: Part) { this.list.push(p); return p; }
  get(id: string) { return this.list.find((p) => p.id === id); }
  /** one bad part must not take the evening down with it */
  each(what: string, f: (p: Part) => void) { for (const p of this.list) { try { f(p); } catch (e) { const k = `${p.id}.${what}`; if (!this.said.has(k)) { this.said.add(k); console.error(`[part ${k}]`, e); } } } }
  private said = new Set<string>();
  save() { const o: Record<string, unknown> = {}; this.each('save', (p) => { if (p.save) o[p.id] = p.save(); }); return o; }
  load(d: Record<string, unknown> | undefined) { this.each('load', (p) => p.load?.(d?.[p.id] ?? null)); }
}
