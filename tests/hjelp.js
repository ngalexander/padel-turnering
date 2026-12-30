// Forutsigbar "tilfeldighet" så testene gir samme svar hver gang.
export function seedet(frø = 1) {
  let a = frø >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const navn = (n) => Array.from({ length: n }, (_, i) => `S${i + 1}`);
