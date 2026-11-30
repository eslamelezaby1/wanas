import { describe, it, expect } from 'vitest';
import { mergeSettings, loadSettings } from '../src/shared/settings';
import { DEFAULT_SETTINGS } from '../src/shared/types';

describe('settings', () => {
  it('loads defaults from garbage', () => {
    expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings({ scale: 'huge' }).scale).toBe(DEFAULT_SETTINGS.scale);
  });
  it('clamps and cleans values', () => {
    const s = mergeSettings(DEFAULT_SETTINGS, { scale: 99, offerEveryMinutes: 0, teamCode: 'ss git/tea!', name: '<script>', positions: { cartX: 3, meX: 0.5 } });
    expect(s.scale).toBe(5);
    expect(s.offerEveryMinutes).toBe(1);
    expect(s.teamCode).toBe('SSGITTEA');
    expect(s.name).toBe('script');
    expect(s.positions).toEqual({ cartX: 1, meX: 0.5 });
  });
  it('cleans the virtual coworker name', () => {
    expect(mergeSettings(DEFAULT_SETTINGS, { demoName: '  <كريمة>  ' }).demoName).toBe('كريمة');
    expect(mergeSettings(DEFAULT_SETTINGS, { demoName: 42 }).demoName).toBe('');
  });
  it('ignores an invalid avatar', () => {
    const s = mergeSettings(DEFAULT_SETTINGS, { avatar: { hair: 'x' } });
    expect(s.avatar).toEqual(DEFAULT_SETTINGS.avatar);
  });
  it('keeps fields that are not in the patch', () => {
    const s = mergeSettings({ ...DEFAULT_SETTINGS, name: 'عمر' }, { sound: false });
    expect(s.name).toBe('عمر');
    expect(s.sound).toBe(false);
  });
});
