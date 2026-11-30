import { cleanName, isValidAvatar } from './protocol';
import { DEFAULT_SETTINGS, type Settings } from './types';

const clamp = (n: unknown, lo: number, hi: number, d: number) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
const bool = (b: unknown, d: boolean) => (typeof b === 'boolean' ? b : d);
const pos = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : null);

/** Merges an untrusted partial update into current settings, keeping only valid values. */
export function mergeSettings(current: Settings, patch: unknown): Settings {
  const p = (patch && typeof patch === 'object' ? patch : {}) as Record<string, any>;
  const out: Settings = { ...current, positions: { ...current.positions } };
  if ('name' in p) out.name = cleanName(p.name) ?? '';
  if ('demoName' in p) out.demoName = cleanName(p.demoName) ?? '';
  if ('teamCode' in p && typeof p.teamCode === 'string') out.teamCode = p.teamCode.replace(/[^\w-]/g, '').slice(0, 32).toUpperCase();
  if ('avatar' in p && isValidAvatar(p.avatar)) out.avatar = { ...p.avatar };
  if ('scale' in p) out.scale = Math.round(clamp(p.scale, 2, 5, current.scale));
  if ('offerEveryMinutes' in p) out.offerEveryMinutes = Math.round(clamp(p.offerEveryMinutes, 1, 120, current.offerEveryMinutes));
  for (const k of ['showSayed', 'showTeam', 'dialogue', 'sound', 'launchAtLogin', 'alwaysOnTop', 'demoTeammate', 'paused'] as const) {
    if (k in p) out[k] = bool(p[k], current[k]);
  }
  if (p.positions && typeof p.positions === 'object') {
    if ('cartX' in p.positions) out.positions.cartX = pos(p.positions.cartX);
    if ('meX' in p.positions) out.positions.meX = pos(p.positions.meX);
  }
  return out;
}

export function loadSettings(raw: unknown): Settings {
  return mergeSettings(DEFAULT_SETTINGS, raw);
}
