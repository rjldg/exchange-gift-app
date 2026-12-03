export type RandomIndex = (n: number) => number;

export const randomIndex: RandomIndex = (n: number): number => {
  if (!Number.isInteger(n) || n < 1 || n > 0x100000000) {
    throw new RangeError(`n must be an integer >= 1, received ${n}`);
  }
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / n) * n;
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) {
      return buf[0] % n;
    }
  }
};
