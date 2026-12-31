// Four hundred lives have to fit in the small drawer a browser gives you, and be put away while somebody waits.
// People turn out to remember a great many of the same things, so every sentence is kept once, on a shelf, and minds keep its number.
import type { Emotion, Feel, Memory, Mind } from './actor';

const E: Emotion[] = ['joy', 'grief', 'anger', 'dread', 'guilt', 'shame', 'pride', 'envy', 'thanks', 'hope', 'love', 'scorn', 'awe', 'relief'];
type Row = number[];
const trim = (r: Row) => { while (r.length > 2 && !r[r.length - 1]) r.pop(); return r; };
const line = (L: number[]) => String.fromCharCode(...L.map((v) => 40 + Math.max(0, Math.min(100, Math.round(v))))), unline = (s: string) => [...s].map((c) => c.charCodeAt(0) - 40);

export class Shelf {
  texts: string[] = []; private at = new Map<string, number>();
  constructor(texts?: string[]) { if (texts) this.texts = texts; }
  put(t: string) { let i = this.at.get(t); if (i === undefined) { i = this.texts.length; this.texts.push(t); this.at.set(t, i); } return i; }
  private mem = (q: Memory): Row => trim([q.day, this.put(q.text), q.v ?? 0, q.e ? E.indexOf(q.e) + 1 : 0, q.w ?? 0, q.n ?? 0, q.core ?? 0]);
  private unmem = (r: Row): Memory => { const q: Memory = { day: r[0], text: this.texts[r[1]] ?? '' }; if (r[2]) q.v = r[2]; if (r[3]) q.e = E[r[3] - 1]; if (r[4]) q.w = r[4]; if (r[5]) q.n = r[5]; if (r[6]) q.core = 1; return q; };
  /** what a mind looks like folded */
  fold(m: Mind): Record<string, unknown> {
    const o: Record<string, unknown> = { memory: m.memory.map(this.mem) }; if (m.old) o.old = m.old.map(this.mem); if (m.arc) o.arc = m.arc.map((q) => [q.day, this.put(q.text)]);
    if (m.emo) o.emo = m.emo.filter((f) => f.v > 0.06).map((f) => trim([E.indexOf(f.k), Math.round(f.v * 100), f.w ?? 0, f.why ? this.put(f.why) + 1 : 0])); if (m.skill) o.skill = line(m.skill); if (m.psy) o.psy = { ...m.psy, f: line(m.psy.f), v: line(m.psy.v), t: line(m.psy.t) };
    if (m.stress !== undefined) o.stress = Math.round(m.stress); if (m.know) o.know = m.know.map(([f, c, s, d]) => [f, Math.round(c), s, d]); return o;
  }
  /** and unfolded again, in place. Minds put away before there was a shelf are left as they are */
  open(m: Mind) {
    const L = (l: unknown): l is Row[] => Array.isArray(l) && (!l.length || Array.isArray(l[0])), x = m as any; if (L(x.memory)) m.memory = x.memory.map(this.unmem); if (L(x.old)) m.old = x.old.map(this.unmem); if (L(x.arc)) m.arc = x.arc.map((r: Row) => ({ day: r[0], text: this.texts[r[1]] ?? '' }));
    if (L(x.emo)) m.emo = x.emo.map((r: Row) => { const f: Feel = { k: E[r[0]], v: r[1] / 100 }; if (r[2]) f.w = r[2]; if (r[3]) f.why = this.texts[r[3] - 1]; return f; }); if (typeof x.skill === 'string') m.skill = unline(x.skill); if (typeof x.psy?.f === 'string') for (const k of ['f', 'v', 't']) x.psy[k] = unline(x.psy[k]);
  }
}
