import { describe, it, expect } from 'vitest';
import { Dialogue, LINES, dayPart, fill } from '../src/shared/dialogue';

describe('dialogue', () => {
  it('does not repeat a line until the category is used up', () => {
    const d = new Dialogue();
    const n = LINES.offer.length;
    const said = new Set(Array.from({ length: n }, () => d.pick('offer')));
    expect(said.size).toBe(n);
  });
  it('respects cooldowns', () => {
    const d = new Dialogue();
    d.pick('idle', {}, 1000);
    expect(d.canSay('idle', 5000, 3000)).toBe(false);
    expect(d.canSay('idle', 5000, 7000)).toBe(true);
  });
  it('fills names and drinks', () => {
    expect(fill('الشاي ده من عند {name}', { name: 'منى' })).toBe('الشاي ده من عند منى');
  });
  it('knows the time of day', () => {
    expect(dayPart(8)).toBe('morning');
    expect(dayPart(14)).toBe('day');
    expect(dayPart(20)).toBe('evening');
    expect(dayPart(2)).toBe('lateNight');
  });
});
