// Everything between the towns: travellers, animals, weather with opinions.
import type { Game } from '../game/game';
import type { Part } from '../game/parts';

export function makeWilds(g: Game): Part { void g; return { id: 'wilds' }; }
