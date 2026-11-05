/** Conversions between HY3 column text and the model's values. */

/** 'MMDDYYYY' -> 'YYYY-MM-DD'; blank stays undefined. */
export function fromHyDate(s: string): string | undefined {
  if (!s) return undefined;
  if (!/^\d{8}$/.test(s)) throw new Error(`Not an HY3 date: "${s}"`);
  return `${s.slice(4)}-${s.slice(0, 2)}-${s.slice(2, 4)}`;
}

/** 'YYYY-MM-DD' -> 'MMDDYYYY'. */
export function toHyDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error(`Not an ISO date: "${iso}"`);
  return `${m[2]}${m[3]}${m[1]}`;
}

/** HY3 times are seconds with two decimals, e.g. '125.40' for 2:05.40. */
export function toHyTime(seconds: number): string {
  return seconds.toFixed(2);
}

export function fromHyTime(s: string): number {
  return s ? Number(s) : 0;
}

/**
 * D1's class column holds the grade, '9' to '12'. The '0' that seems to come
 * first ('012') is the end of the age column: age 0, no birth date.
 */
export function toHyGrade(grade: number): string {
  return String(grade);
}

const CLASS_YEARS: Record<string, number> = { FR: 9, SO: 10, JR: 11, SR: 12 };

/** '9'-'12', or a class year: 'FR' 'SO' 'JR' 'SR'. Anything else reads as no grade. */
export function fromHyGrade(s: string): number | undefined {
  if (/^\d+$/.test(s)) return Number(s);
  return CLASS_YEARS[s.toUpperCase()];
}

export function optNumber(s: string | undefined): number | undefined {
  return s ? Number(s) : undefined;
}

/** File timestamp in the file's own form: date 'MMDDYYYY', time ' 9:12 AM'. */
export function hyTimestamp(d: Date): { date: string; time: string } {
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = d.getHours() % 12 || 12;
  return {
    date: `${pad(d.getMonth() + 1)}${pad(d.getDate())}${d.getFullYear()}`,
    time: `${h}:${pad(d.getMinutes())} ${d.getHours() < 12 ? 'AM' : 'PM'}`,
  };
}
