/**
 * Seedable PRNG (Mulberry32) + Daily Seed helper.
 * Pure ES module (works identically in browser & Node.js).
 */
export function hashStringToSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRNG(seed = Date.now()) {
  let state = (typeof seed === 'string' ? hashStringToSeed(seed) : seed) >>> 0;
  if (state === 0) state = 0x9e3779b9;

  return {
    getState() {
      return state;
    },
    setState(nextState) {
      state = (nextState >>> 0) || 0x9e3779b9;
    },
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, maxInclusive) {
      return min + Math.floor(this.next() * (maxInclusive - min + 1));
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    shuffle(list) {
      const arr = list.slice();
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(this.next() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
  };
}

export function getTodayDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
