import { createHmac, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { DRINKS, PRESET_MESSAGES, type AvatarConfig, type Drink, type HairStyle } from './types';

/** Messages exchanged between teammates over the local network. */
export type Payload =
  | { type: 'hello'; name: string; avatar: AvatarConfig }
  | { type: 'drink'; drink: Drink }
  | { type: 'msg'; index: number }
  | { type: 'text'; text: string }
  | { type: 'drank'; drink: Drink }
  | { type: 'bye' };

export interface Envelope {
  v: 1;
  from: string;
  to: string | null;
  ts: number;
  nonce: string;
  body: Payload;
  mac: string;
}

export const MAX_FRAME_BYTES = 4096;
export const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

/** Public, non-secret tag advertised on the network so teams can find each other. */
export function teamTag(teamCode: string): string {
  return createHash('sha256').update('amm-sayed-tag:' + normalizeTeamCode(teamCode)).digest('hex').slice(0, 16);
}

export function normalizeTeamCode(code: string): string {
  return code.trim().toUpperCase();
}

/**
 * With no team code, everyone running ونس on the same network shares this one and sees each
 * other. Typing a code makes a private team that only people with the same code can see.
 */
export const OPEN_NETWORK_CODE = 'QA3DA-EVERYONE-ON-THIS-NETWORK';
export function effectiveTeamCode(code: string): string {
  return normalizeTeamCode(code) || OPEN_NETWORK_CODE;
}

function teamKey(teamCode: string): Buffer {
  return createHash('sha256').update('amm-sayed-key:' + normalizeTeamCode(teamCode)).digest();
}

function signingString(e: Omit<Envelope, 'mac'>): string {
  return JSON.stringify([e.v, e.from, e.to, e.ts, e.nonce, e.body]);
}

export function seal(teamCode: string, from: string, to: string | null, body: Payload, now = Date.now()): Envelope {
  const base = { v: 1 as const, from, to, ts: now, nonce: randomBytes(8).toString('hex'), body };
  const mac = createHmac('sha256', teamKey(teamCode)).update(signingString(base)).digest('hex');
  return { ...base, mac };
}

const HEX = /^[0-9a-f]+$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;
const ID = /^[0-9a-f]{16,32}$/;
const HAIR_STYLES: HairStyle[] = ['short', 'long', 'curly', 'bald'];

export function isValidAvatar(a: unknown): a is AvatarConfig {
  if (!a || typeof a !== 'object') return false;
  const o = a as Record<string, unknown>;
  return (
    HAIR_STYLES.includes(o.hairStyle as HairStyle) &&
    ['hair', 'skin', 'shirt', 'pants', 'shoes'].every((k) => typeof o[k] === 'string' && COLOR.test(o[k] as string)) &&
    typeof o.glasses === 'boolean' &&
    typeof o.beard === 'boolean' &&
    (o.gender === undefined || o.gender === 'male' || o.gender === 'female')
  );
}

export const MAX_MESSAGE_CHARS = 80;

/** Cleans a typed message: no control characters or angle brackets, single spaces, 80 characters at most. */
export function cleanMessage(text: unknown): string | null {
  if (typeof text !== 'string') return null;
  const t = text.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_MESSAGE_CHARS).trim();
  return t.length ? t : null;
}

export function cleanName(name: unknown): string | null {
  if (typeof name !== 'string') return null;
  const n = name.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 24);
  return n.length ? n : null;
}

function isValidPayload(b: unknown): b is Payload {
  if (!b || typeof b !== 'object') return false;
  const o = b as Record<string, unknown>;
  switch (o.type) {
    case 'hello':
      return cleanName(o.name) === o.name && isValidAvatar(o.avatar);
    case 'drink':
    case 'drank':
      return DRINKS.includes(o.drink as Drink);
    case 'msg':
      return Number.isInteger(o.index) && (o.index as number) >= 0 && (o.index as number) < PRESET_MESSAGES.length;
    case 'text':
      return cleanMessage(o.text) === o.text;
    case 'bye':
      return true;
    default:
      return false;
  }
}

/**
 * Parses and verifies one frame from the network. Returns null for anything that is
 * malformed, too old, not addressed to us, or not signed with our team code.
 */
export function open(raw: string, teamCode: string, myId: string, now = Date.now()): Envelope | null {
  if (typeof raw !== 'string' || raw.length > MAX_FRAME_BYTES) return null;
  let e: Envelope;
  try {
    e = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!e || typeof e !== 'object' || e.v !== 1) return null;
  if (typeof e.from !== 'string' || !ID.test(e.from) || e.from === myId) return null;
  if (e.to !== null && e.to !== myId) return null;
  if (typeof e.ts !== 'number' || Math.abs(now - e.ts) > MAX_CLOCK_SKEW_MS) return null;
  if (typeof e.nonce !== 'string' || !HEX.test(e.nonce) || e.nonce.length !== 16) return null;
  if (typeof e.mac !== 'string' || !HEX.test(e.mac) || e.mac.length !== 64) return null;
  if (!isValidPayload(e.body)) return null;
  const expected = createHmac('sha256', teamKey(teamCode)).update(signingString(e)).digest();
  const given = Buffer.from(e.mac, 'hex');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return e;
}

/** Remembers recent nonces so a captured frame can't be replayed. */
export class ReplayGuard {
  private seen = new Map<string, number>();
  check(e: Envelope, now = Date.now()): boolean {
    for (const [k, t] of this.seen) if (now - t > MAX_CLOCK_SKEW_MS * 2) this.seen.delete(k);
    const key = e.from + ':' + e.nonce;
    if (this.seen.has(key)) return false;
    this.seen.set(key, now);
    return true;
  }
}
