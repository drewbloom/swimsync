/**
 * Files waiting to be downloaded or read: a build's zip and readback, or what a
 * coach uploaded. Each is kept for HOURS, encrypted with a key that's only in
 * its link, so the stored copy can't be read without the link.
 */

export const HOURS = 24;

/** The part of a Workers KV namespace this uses. */
export interface Kv {
  get(key: string, type: 'arrayBuffer'): Promise<ArrayBuffer | null>;
  put(key: string, value: ArrayBuffer | Uint8Array, options?: { expirationTtl?: number }): Promise<void>;
}

export interface StoredFile {
  name: string;
  data: Uint8Array;
}

export interface Stored {
  files: StoredFile[];
  /** A build's readback, shown on its download page. */
  readback?: string;
}

/** 18 random bytes as 24 URL-safe characters. */
export function newToken(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(18)));
}

export const TOKEN = /^[A-Za-z0-9_-]{24}$/;

/** f: a build, u: an upload. Each has its own keys, so one kind of link can't reach the other's files. */
export type Kind = 'f' | 'u';

async function keysFor(kind: Kind, token: string) {
  const digest = async (text: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  const id = [...(await digest(`id:${kind}:${token}`))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey('raw', await digest(`key:${kind}:${token}`), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { id, key };
}

export async function put(kv: Kv, kind: Kind, token: string, stored: Stored): Promise<void> {
  const { id, key } = await keysFor(kind, token);
  const json = JSON.stringify({ ...stored, files: stored.files.map((f) => ({ name: f.name, data: toBase64Url(f.data) })) });
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(json)));
  const value = new Uint8Array(iv.length + sealed.length);
  value.set(iv);
  value.set(sealed, iv.length);
  await kv.put(id, value, { expirationTtl: HOURS * 3600 });
}

export async function get(kv: Kv, kind: Kind, token: string): Promise<Stored | null> {
  if (!TOKEN.test(token)) return null;
  const { id, key } = await keysFor(kind, token);
  const value = await kv.get(id, 'arrayBuffer');
  if (!value) return null;
  const bytes = new Uint8Array(value);
  try {
    const json = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12));
    const parsed = JSON.parse(new TextDecoder().decode(json)) as { files: { name: string; data: string }[]; readback?: string };
    return { ...parsed, files: parsed.files.map((f) => ({ name: f.name, data: fromBase64Url(f.data) })) };
  } catch {
    return null;
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let text = '';
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const raw = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
