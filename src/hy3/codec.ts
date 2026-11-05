import { BODY_LENGTH, checksum } from './checksum.ts';
import { layouts, type Layout } from './layouts.ts';

export type Fields = Record<string, string>;

export interface HyRecord {
  type: string;
  /**
   * Field values with their padding removed: leading spaces off a right-aligned
   * field, trailing spaces off a left-aligned one. Any other space is kept, so
   * a value that isn't where its layout says (a results file's event number,
   * which ends a column early) still re-encodes byte for byte. Types without a
   * layout carry `body`.
   */
  fields: Fields;
}

function layoutFor(type: string): Layout | undefined {
  return layouts[type];
}

/** Decode one 130-character line. Throws on a bad checksum or text outside every known field. */
const safeType = (body: string) => body.slice(0, 2).replace(/[^A-Z0-9]/g, '?');

export function decodeLine(line: string): HyRecord {
  if (line.length !== BODY_LENGTH + 2) {
    throw new Error(`HY3 line must be ${BODY_LENGTH + 2} characters, got ${line.length}`);
  }
  const body = line.slice(0, BODY_LENGTH);
  if (checksum(body) !== line.slice(BODY_LENGTH)) {
    throw new Error(`Bad checksum on a ${safeType(body)} line: the file is damaged or was edited by hand`);
  }
  const type = body.slice(0, 2);
  const layout = layoutFor(type);
  if (!layout) return { type, fields: { body: body.slice(2).trimEnd() } };

  const covered = new Array<boolean>(BODY_LENGTH).fill(false);
  covered[0] = covered[1] = true;
  const fields: Fields = {};
  for (const [name, f] of Object.entries(layout)) {
    const start = f.col - 1;
    const text = body.slice(start, start + f.len);
    fields[name] = f.align === 'R' ? text.trimStart() : text.trimEnd();
    if (!fields[name].trim()) fields[name] = '';
    for (let i = start; i < start + f.len; i++) covered[i] = true;
  }
  const stray = [...body].findIndex((c, i) => c !== ' ' && !covered[i]);
  if (stray >= 0) {
    throw new Error(`${safeType(body)} line has text at column ${stray + 1} that no field covers`);
  }
  return { type, fields };
}

function writeFields(chars: string[], type: string, layout: Layout, fields: Fields) {
  for (const [name, value] of Object.entries(fields)) {
    // Files are latin1: anything else would reach the file as some other byte.
    if (/[^\x20-\x7e\x80-\xff]/.test(value)) throw new Error(`"${value}" has a character that can't go in a Meet Manager file`);
    const f = layout[name];
    if (!f) throw new Error(`${type} has no field named ${name}`);
    if (value.length > f.len) {
      throw new Error(`${type}.${name} is ${f.len} characters wide; "${value}" does not fit`);
    }
    const padded = f.align === 'L' ? value.padEnd(f.len) : value.padStart(f.len);
    [...padded].forEach((c, i) => (chars[f.col - 1 + i] = c));
  }
}

/** Encode a record. Unset fields are blank; a value wider than its field is an error, not a truncation. */
export function encodeLine(type: string, fields: Fields): string {
  const chars = new Array<string>(BODY_LENGTH).fill(' ');
  chars[0] = type[0] ?? ' ';
  chars[1] = type[1] ?? ' ';
  const layout = layoutFor(type);
  if (!layout) {
    const body = fields.body ?? '';
    if (body.length > BODY_LENGTH - 2) throw new Error(`${type} body is too long`);
    [...body].forEach((c, i) => (chars[i + 2] = c));
  } else {
    writeFields(chars, type, layout, fields);
  }
  const body = chars.join('');
  return body + checksum(body);
}

/** Overwrite some fields of an existing line, keep every other byte, and re-checksum. */
export function patchLine(line: string, fields: Fields): string {
  const { type } = decodeLine(line);
  const layout = layoutFor(type);
  if (!layout) throw new Error(`${type} has no layout to patch`);
  const chars = [...line.slice(0, BODY_LENGTH)];
  writeFields(chars, type, layout, fields);
  const body = chars.join('');
  return body + checksum(body);
}
