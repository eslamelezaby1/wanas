import { describe, it, expect } from 'vitest';
import { seal, open, teamTag, ReplayGuard, isValidAvatar, cleanName, cleanMessage, effectiveTeamCode, OPEN_NETWORK_CODE } from '../src/shared/protocol';
import { DEFAULT_AVATAR } from '../src/shared/types';

const A = 'a'.repeat(32), B = 'b'.repeat(32), TEAM = 'ssgit-tea';

describe('protocol', () => {
  it('round-trips a signed message between teammates', () => {
    const e = seal(TEAM, A, B, { type: 'drink', drink: 'tea' });
    const got = open(JSON.stringify(e), 'SSGIT-TEA ', B);
    expect(got?.body).toEqual({ type: 'drink', drink: 'tea' });
  });
  it('rejects a message from another team', () => {
    const e = seal('OTHER', A, B, { type: 'drink', drink: 'tea' });
    expect(open(JSON.stringify(e), TEAM, B)).toBeNull();
  });
  it('rejects tampered content', () => {
    const e = seal(TEAM, A, B, { type: 'msg', index: 0 });
    (e.body as any).index = 1;
    expect(open(JSON.stringify(e), TEAM, B)).toBeNull();
  });
  it('rejects messages addressed to someone else, from yourself, or stale', () => {
    const e = seal(TEAM, A, B, { type: 'bye' });
    expect(open(JSON.stringify(e), TEAM, 'c'.repeat(32))).toBeNull();
    expect(open(JSON.stringify(seal(TEAM, B, null, { type: 'bye' })), TEAM, B)).toBeNull();
    const old = seal(TEAM, A, B, { type: 'bye' }, Date.now() - 10 * 60_000);
    expect(open(JSON.stringify(old), TEAM, B)).toBeNull();
  });
  it('rejects unknown drinks, free text messages and oversized frames', () => {
    expect(open(JSON.stringify(seal(TEAM, A, B, { type: 'drink', drink: 'beer' as any })), TEAM, B)).toBeNull();
    expect(open(JSON.stringify(seal(TEAM, A, B, { type: 'msg', index: 99 })), TEAM, B)).toBeNull();
    expect(open('x'.repeat(5000), TEAM, B)).toBeNull();
    expect(open('not json', TEAM, B)).toBeNull();
  });
  it('accepts a hello with a valid avatar only', () => {
    expect(open(JSON.stringify(seal(TEAM, A, B, { type: 'hello', name: 'عمر', avatar: DEFAULT_AVATAR })), TEAM, B)).not.toBeNull();
    const bad = { ...DEFAULT_AVATAR, hair: 'red; drop' };
    expect(open(JSON.stringify(seal(TEAM, A, B, { type: 'hello', name: 'عمر', avatar: bad as any })), TEAM, B)).toBeNull();
    expect(open(JSON.stringify(seal(TEAM, A, B, { type: 'hello', name: '<b>x</b>', avatar: DEFAULT_AVATAR })), TEAM, B)).toBeNull();
  });
  it('blocks replays', () => {
    const g = new ReplayGuard();
    const e = seal(TEAM, A, B, { type: 'drink', drink: 'mint' });
    expect(g.check(e)).toBe(true);
    expect(g.check(e)).toBe(false);
  });
  it('team tag ignores case and spaces and does not reveal the code', () => {
    expect(teamTag(' ssgit-tea')).toBe(teamTag('SSGIT-TEA'));
    expect(teamTag('SSGIT-TEA')).not.toContain('SSGIT');
  });
  it('validates names and avatars', () => {
    expect(cleanName('  أحمد  ')).toBe('أحمد');
    expect(cleanName('')).toBeNull();
    expect(isValidAvatar({ ...DEFAULT_AVATAR, hairStyle: 'mohawk' })).toBe(false);
    expect(isValidAvatar({ ...DEFAULT_AVATAR, gender: 'female' })).toBe(true);
    expect(isValidAvatar({ ...DEFAULT_AVATAR, gender: undefined })).toBe(true);
    expect(isValidAvatar({ ...DEFAULT_AVATAR, gender: 'other' })).toBe(false);
  });
});

describe('typed messages', () => {
  it('carries a cleaned message between teammates', () => {
    const e = seal(TEAM, A, B, { type: 'text', text: 'الاجتماع اتأجل ساعة' });
    expect(open(JSON.stringify(e), TEAM, B)?.body).toEqual({ type: 'text', text: 'الاجتماع اتأجل ساعة' });
  });
  it('rejects messages that are too long, empty or contain markup', () => {
    expect(open(JSON.stringify(seal(TEAM, A, B, { type: 'text', text: 'x'.repeat(81) })), TEAM, B)).toBeNull();
    expect(open(JSON.stringify(seal(TEAM, A, B, { type: 'text', text: '' })), TEAM, B)).toBeNull();
    expect(open(JSON.stringify(seal(TEAM, A, B, { type: 'text', text: '<img src=x>' })), TEAM, B)).toBeNull();
  });
  it('cleans what the user typed', () => {
    expect(cleanMessage('  hi\n\n there  ')).toBe('hi there');
    expect(cleanMessage('<b>')).toBe('b');
    expect(cleanMessage('   ')).toBeNull();
    expect(cleanMessage('y'.repeat(200))?.length).toBe(80);
  });
});

describe('team code is optional', () => {
  it('with no code, everyone shares the open network', () => {
    expect(effectiveTeamCode('')).toBe(OPEN_NETWORK_CODE);
    expect(effectiveTeamCode('   ')).toBe(OPEN_NETWORK_CODE);
    expect(teamTag(effectiveTeamCode(''))).toBe(teamTag(effectiveTeamCode(' ')));
  });
  it('a private code is separate from the open network', () => {
    expect(effectiveTeamCode('ssgit-tea')).toBe('SSGIT-TEA');
    expect(teamTag(effectiveTeamCode('ssgit-tea'))).not.toBe(teamTag(effectiveTeamCode('')));
    const e = seal(effectiveTeamCode(''), A, B, { type: 'drink', drink: 'tea' });
    expect(open(JSON.stringify(e), effectiveTeamCode('SSGIT-TEA'), B)).toBeNull();
    expect(open(JSON.stringify(e), effectiveTeamCode(''), B)).not.toBeNull();
  });
});
