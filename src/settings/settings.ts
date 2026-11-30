import { drawPerson } from '../renderer/sprites';
import type { AvatarConfig, Gender, HairStyle, Settings } from '../shared/types';


const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
let s: Settings;

const OPTIONS: { key: keyof AvatarConfig; label: string; colors?: string[]; chips?: [string, string][] }[] = [
  { key: 'gender', label: 'النوع', chips: [['male', 'ذكر'], ['female', 'أنثى']] },
  { key: 'hairStyle', label: 'الشعر', chips: [['short', 'قصير'], ['long', 'طويل'], ['curly', 'كيرلي'], ['bald', 'أصلع']] },
  { key: 'hair', label: 'لون الشعر', colors: ['#141414', '#3B2416', '#5A2E1A', '#8A5A2B', '#C9A063', '#9A9A96'] },
  { key: 'skin', label: 'لون البشرة', colors: ['#F2C9A0', '#E8B48A', '#E0A878', '#C98A52', '#B9794A', '#8D5A34', '#6A4026'] },
  { key: 'shirt', label: 'التيشيرت', colors: ['#1D9E75', '#D85A30', '#7F77DD', '#378ADD', '#E2B13C', '#C2457A', '#F1EFE8', '#2C2C2A'] },
  { key: 'pants', label: 'البنطلون', colors: ['#2F4A7A', '#3E3B39', '#3C3489', '#6B5A44', '#888780', '#1E2A3A'] },
  { key: 'shoes', label: 'الجزمة', colors: ['#F1EFE8', '#2C2C2A', '#8A5A2B', '#D85A30'] },
  { key: 'glasses', label: 'نضارة', chips: [['false', 'من غير'], ['true', 'بنضارة']] },
  { key: 'beard', label: 'دقن', chips: [['false', 'من غير'], ['true', 'بدقن']] },
];

let savedTimer: number | null = null;
async function update(patch: Partial<Settings>) {
  const next = await window.amm.updateSettings(patch);
  if (next) s = next;
  const el = $('saved');
  el.textContent = 'اتحفظ';
  if (savedTimer) clearTimeout(savedTimer);
  savedTimer = window.setTimeout(() => (el.textContent = ''), 1200);
}

function preview() {
  const cv = $<HTMLCanvasElement>('preview');
  const g = drawPerson(s.avatar, { leg: 0, arm: 'wave', glass: false });
  const ctx = cv.getContext('2d')!;
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.drawImage(g.toCanvas(), 0, 0);
}

function setAvatar(key: keyof AvatarConfig, value: string) {
  const v = key === 'glasses' || key === 'beard' ? value === 'true' : (value as HairStyle | Gender);
  s = { ...s, avatar: { ...s.avatar, [key]: v } as AvatarConfig };
  if (key === 'gender' && value === 'female') {
    // a sensible starting look; everything can still be changed afterwards
    s.avatar.beard = false;
    if (s.avatar.hairStyle === 'short' || s.avatar.hairStyle === 'bald') s.avatar.hairStyle = 'long';
  }
  renderRows();
  preview();
  update({ avatar: s.avatar });
}

function renderRows() {
  const rows = $('rows');
  rows.innerHTML = '';
  for (const o of OPTIONS) {
    if (o.key === 'beard' && s.avatar.gender === 'female') continue;
    const row = document.createElement('div');
    row.className = 'row';
    const lab = document.createElement('div');
    lab.textContent = o.label;
    row.appendChild(lab);
    const box = document.createElement('div');
    box.className = o.colors ? 'swatches' : 'chips';
    const current = String(s.avatar[o.key] ?? (o.key === 'gender' ? 'male' : ''));
    if (o.colors)
      for (const c of o.colors) {
        const b = document.createElement('button');
        b.className = 'sw' + (c.toLowerCase() === current.toLowerCase() ? ' on' : '');
        b.style.background = c;
        b.title = c;
        b.onclick = () => setAvatar(o.key, c);
        box.appendChild(b);
      }
    else
      for (const [val, text] of o.chips!) {
        const b = document.createElement('button');
        b.className = 'chip' + (val === current ? ' on' : '');
        b.textContent = text;
        b.onclick = () => setAvatar(o.key, val);
        box.appendChild(b);
      }
    row.appendChild(box);
    rows.appendChild(row);
  }
}

function fill() {
  $<HTMLInputElement>('name').value = s.name;
  $<HTMLInputElement>('team').value = s.teamCode;
  $<HTMLInputElement>('scale').value = String(s.scale);
  $<HTMLInputElement>('offer').value = String(s.offerEveryMinutes);
  $('offerVal').textContent = String(s.offerEveryMinutes);
  for (const k of ['showSayed', 'showTeam', 'dialogue', 'sound', 'launchAtLogin', 'alwaysOnTop', 'demoTeammate'] as const) $<HTMLInputElement>(k).checked = s[k];
  $<HTMLInputElement>('demoName').value = s.demoName;
  renderRows();
  preview();
}

function debounce<T extends unknown[]>(fn: (...a: T) => void, ms: number) {
  let t: number | null = null;
  return (...a: T) => {
    if (t) clearTimeout(t);
    t = window.setTimeout(() => fn(...a), ms);
  };
}

async function init() {
  const got = await window.amm.getSettings();
  if (!got) return;
  s = got;
  fill();
  $<HTMLInputElement>('name').addEventListener('input', debounce((e: Event) => update({ name: (e.target as HTMLInputElement).value }), 400));
  $<HTMLInputElement>('team').addEventListener('input', debounce((e: Event) => update({ teamCode: (e.target as HTMLInputElement).value }), 700));
  $<HTMLInputElement>('scale').addEventListener('change', (e) => update({ scale: Number((e.target as HTMLInputElement).value) }));
  $<HTMLInputElement>('offer').addEventListener('input', (e) => ($('offerVal').textContent = (e.target as HTMLInputElement).value));
  $<HTMLInputElement>('offer').addEventListener('change', (e) => update({ offerEveryMinutes: Number((e.target as HTMLInputElement).value) }));
  $<HTMLInputElement>('demoName').addEventListener('input', debounce((e: Event) => update({ demoName: (e.target as HTMLInputElement).value }), 400));
  // switches flipped from the menu bar should show here too; text boxes are left alone while typing
  window.amm.onSettingsChanged((next) => {
    s = next;
    for (const k of ['showSayed', 'showTeam', 'dialogue', 'sound', 'launchAtLogin', 'alwaysOnTop', 'demoTeammate'] as const)
      $<HTMLInputElement>(k).checked = next[k];
  });
  for (const k of ['showSayed', 'showTeam', 'dialogue', 'sound', 'launchAtLogin', 'alwaysOnTop', 'demoTeammate'] as const)
    $<HTMLInputElement>(k).addEventListener('change', (e) => update({ [k]: (e.target as HTMLInputElement).checked }));
}
init();
