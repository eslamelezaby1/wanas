import { describe, it, expect } from 'vitest';
import { drawSayed, drawPerson, drawCart, SAYED_W, SAYED_H } from '../src/renderer/sprites';
import { DEFAULT_AVATAR } from '../src/shared/types';

const filled = (g: { px: unknown[] }) => g.px.filter(Boolean).length;

describe('sprites', () => {
  it('draws Uncle Sayed in every arm pose without leaving the frame', () => {
    for (const arm of ['down', 'wave1', 'wave2', 'carry', 'pour', 'stir'] as const) {
      const g = drawSayed({ leg: 0, arm, glass: true });
      expect(g.w).toBe(SAYED_W);
      expect(g.h).toBe(SAYED_H);
      expect(filled(g)).toBeGreaterThan(400);
    }
  });
  it('draws every hair style and pose for the avatar', () => {
    for (const gender of ['male', 'female', undefined] as const)
      for (const hairStyle of ['short', 'long', 'curly', 'bald'] as const)
        for (const arm of ['down', 'hold', 'drink', 'up', 'wave'] as const)
          expect(filled(drawPerson({ ...DEFAULT_AVATAR, gender, hairStyle, glasses: true, beard: true }, { leg: 1, arm, glass: true }))).toBeGreaterThan(250);
  });
  it('removes glasses from the cart as they are taken', () => {
    expect(filled(drawCart(3))).toBeGreaterThan(filled(drawCart(0)));
  });
});
