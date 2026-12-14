// Seeded pseudo-random generator (mulberry32) so a ?seed=N run is reproducible
// and the screenshot staging can stage the same scene twice.

/** Make a generator returning floats in [0, 1) from an integer seed. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uniform float in [a, b) from an existing generator. */
export function rangeOf(next, a, b) {
  return a + next() * (b - a);
}

/** Uniform integer in [a, b] inclusive. */
export function intOf(next, a, b) {
  return a + Math.floor(next() * (b - a + 1));
}

/** Pick one element of a list. */
export function pickOf(next, list) {
  return list[Math.floor(next() * list.length)];
}
