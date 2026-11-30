// Fingerprints every pose of every character. If a sprite changes by even one pixel,
// this fails and shows which pose. When the change is on purpose, accept it with:
//   npx vitest run tests/art.test.ts -u
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { drawSayed, drawPerson, drawCart, drawCup, drawWheel } from '../src/renderer/sprites';
import { DEFAULT_AVATAR, type AvatarConfig } from '../src/shared/types';

const print = (g: { w: number; h: number; px: unknown[] }) =>
  `${g.w}x${g.h}:` + createHash('sha256').update(JSON.stringify(g.px)).digest('hex').slice(0, 16);

describe('pixel art stays the same', () => {
  it('Uncle Abdo', () => {
    const out: Record<string, string> = {};
    for (const arm of ['down', 'wave1', 'wave2', 'carry', 'pour', 'stir'] as const)
      for (const leg of [0, 1, 2] as const)
        for (const eyes of ['open', 'closed', 'wide'] as const)
          out[`${arm}-${leg}-${eyes}`] = print(drawSayed({ arm, leg, eyes, glass: true }));
    out['talking'] = print(drawSayed({ arm: 'down', leg: 0, mouth: 'open' }));
    expect(out).toMatchSnapshot();
  });

  it('people, every look and pose', () => {
    const looks: Record<string, AvatarConfig> = {
      default: DEFAULT_AVATAR,
      female: { ...DEFAULT_AVATAR, gender: 'female', hairStyle: 'long', shirt: '#C2457A' },
      curlyGlasses: { ...DEFAULT_AVATAR, hairStyle: 'curly', glasses: true },
      baldBeard: { ...DEFAULT_AVATAR, hairStyle: 'bald', beard: true },
    };
    const out: Record<string, string> = {};
    for (const [name, look] of Object.entries(looks))
      for (const arm of ['down', 'hold', 'drink', 'up', 'wave'] as const)
        for (const eyes of ['open', 'closed', 'wide'] as const)
          out[`${name}-${arm}-${eyes}`] = print(drawPerson(look, { leg: 0, arm, eyes, glass: arm === 'hold' || arm === 'drink' }));
    expect(out).toMatchSnapshot();
  });

  it('the cart, wheels and cups', () => {
    const out: Record<string, string> = {};
    for (const n of [0, 1, 2, 3]) out[`cart-${n}`] = print(drawCart(n));
    for (const a of [0, 1, 2, 3]) out[`wheel-${a}`] = print(drawWheel((a * Math.PI) / 8));
    out.cup = print(drawCup('#A3431A'));
    expect(out).toMatchSnapshot();
  });
});
