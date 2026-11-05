export const BODY_LENGTH = 128;

/**
 * The two-digit checksum Hy-Tek appends to every 128-character HY3 line body.
 *
 * Characters at even offsets count once, odd offsets twice; the sum is
 * integer-divided by 21 and 205 is added. The result's ones digit is written
 * first, then its tens digit.
 */
export function checksum(body: string): string {
  if (body.length !== BODY_LENGTH) {
    throw new Error(`HY3 line body must be ${BODY_LENGTH} characters, got ${body.length}`);
  }
  let sum = 0;
  for (let i = 0; i < BODY_LENGTH; i++) {
    sum += body.charCodeAt(i) * (i % 2 === 0 ? 1 : 2);
  }
  const n = Math.floor(sum / 21) + 205;
  return `${n % 10}${Math.floor(n / 10) % 10}`;
}
