/**
 * Deterministic, seedable random streams for story-relevant decisions.
 *
 * One run seed; one independent stream per purpose. A stream's sequence depends only on (seed, stream name) and how
 * many numbers *that* stream has drawn, so ambient code drawing more numbers can never change which witness was
 * picked or which variant runs. Stream states are plain numbers and round-trip through saves.
 *
 * Existing ambient systems (chatter, audio, arrival jitter) still use Math.random; they are not story-relevant.
 * Story systems added from Prompt 37 on must draw from a stream here instead.
 */

/** Known streams. Add a name here rather than sharing a stream between unrelated purposes. */
export const RNG_STREAMS = [
  'scenario_variant',
  'npc_assignment',
  'source_schedule',
  'clue_text',
  'dialogue_variation',
  'director',
  'incident',
  /** Reserved for fictional prop placement (Prompts 50–51). Nothing draws from it yet. */
  'prop_assignment',
] as const;
export type RngStreamName = (typeof RNG_STREAMS)[number];

/** cyrb53-style 32-bit string hash: stable across platforms. */
export function hashString(text: string): number {
  let h1 = 0xdeadbeef ^ 0;
  let h2 = 0x41c6ce57 ^ 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 ^ h2) >>> 0;
}

export class RngStream {
  private s: number;

  constructor(state: number) {
    this.s = state >>> 0;
  }

  /** Current state; pass it back to `RunRng.restore` to continue the same sequence. */
  get state(): number {
    return this.s;
  }

  /** Uniform in [0, 1). mulberry32. */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Integer in [0, maxExclusive). */
  int(maxExclusive: number): number {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) throw new Error(`RngStream.int needs a positive integer, got ${maxExclusive}`);
    return Math.floor(this.next() * maxExclusive);
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('RngStream.pick from an empty list');
    return items[this.int(items.length)]!;
  }
}

export class RunRng {
  private readonly streams = new Map<RngStreamName, RngStream>();

  constructor(readonly seed: string) {}

  stream(name: RngStreamName): RngStream {
    let s = this.streams.get(name);
    if (!s) {
      s = new RngStream(hashString(`${this.seed}::${name}`));
      this.streams.set(name, s);
    }
    return s;
  }

  /** States of the streams used so far. Unused streams are omitted and start fresh from the seed on restore. */
  snapshot(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [name, s] of this.streams) out[name] = s.state;
    return out;
  }

  /** Same seed + snapshot = same future draws. Unknown names and non-numbers in the snapshot are ignored. */
  static restore(seed: string, snapshot: Readonly<Record<string, unknown>>): RunRng {
    const rng = new RunRng(seed);
    for (const name of RNG_STREAMS) {
      const v = snapshot[name];
      if (typeof v === 'number' && Number.isFinite(v)) rng.streams.set(name, new RngStream(v));
    }
    return rng;
  }
}
