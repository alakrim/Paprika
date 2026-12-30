import type { Builder, TerrainKit } from './builder';
import type { RealmMood } from './realm';

export interface SettlementDef {
  faction: string;
  /** number of simulated inhabitants (cities 34-48, towns 10-20, camps 5-10) */
  pop: number;
  /** race weights */
  races?: Record<string, number>;
  /** relative job weights beyond what the 'work' spots already ask for */
  jobs?: Record<string, number>;
  /** 0..5 starting wealth and stores */
  wealth?: number;
  /** resources the hinterland yields: food wood ore cloth herbs fish gems */
  yields?: Partial<Record<'food' | 'wood' | 'ore' | 'cloth' | 'herbs' | 'fish' | 'gems', number>>;
  slavery?: boolean;
}

export interface LocationDef {
  id: string;
  /** one evocative line shown when the player first arrives */
  tagline?: string;
  settlement?: SettlementDef;
  terrain?(t: TerrainKit): void;
  build(b: Builder): void;
}

export interface CaveDef extends LocationDef {
  /** square size in metres (128, 160 or 192) */
  size: number;
  /** height of the solid rock the rooms are carved from (3.5 - 6) */
  wallH?: number;
  /** water level (relative to floor 0) for the whole cave; omit = dry */
  water?: number;
  mood?: Partial<RealmMood>;
}

export const defineLocation = (d: LocationDef) => d;
export const defineCave = (d: CaveDef) => d;
