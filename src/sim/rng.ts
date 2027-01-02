/** Seeded randomness (mulberry32). The state is a plain number so it can live inside RunState. */
export function nextRandom(rngState: number): { value: number; rngState: number } {
  const next = (rngState + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, rngState: next };
}

/** Whole number from min to max, both included. */
export function nextInt(rngState: number, min: number, max: number): { value: number; rngState: number } {
  const r = nextRandom(rngState);
  return { value: min + Math.floor(r.value * (max - min + 1)), rngState: r.rngState };
}
