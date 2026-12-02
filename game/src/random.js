// A small seeded random generator (mulberry32) so a screenshot seed replays the same
// field, and the live game can take a fresh seed every run.
export function createRandom(seed) {
  let a = seed >>> 0;
  function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(min, max) {
      return min + next() * (max - min);
    },
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    angle() {
      return next() * Math.PI * 2;
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
  };
}
