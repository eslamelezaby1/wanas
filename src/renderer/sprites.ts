/**
 * Procedural pixel art. Every character is drawn on a small pixel grid from simple shapes,
 * then shaded (light from the top left) and outlined, so it stays consistent and lets the
 * avatar take any colors. To use hand-drawn art instead, see docs/ASSETS.md.
 */
import type { AvatarConfig } from '../shared/types';

type RGBA = [number, number, number, number];

export function hex(h: string, a = 255): RGBA {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
}
function mix(c: RGBA, t: RGBA | [number, number, number], k: number): RGBA {
  return [c[0] * (1 - k) + t[0] * k, c[1] * (1 - k) + t[1] * k, c[2] * (1 - k) + t[2] * k, c[3]].map(Math.round) as RGBA;
}
const INK: RGBA = [20, 10, 6, 255];
const WHITE: RGBA = [255, 250, 240, 255];
const DARK = hex('#141414');
const LIP = hex('#7A2E1E');
const LIP_D = hex('#5A1E12');
const GLASS = hex('#E4EEF0');
const TEA = hex('#A3431A');
const TEA_HI = hex('#C8642E');

export class Grid {
  px: (RGBA | null)[];
  mat: (string | null)[];
  constructor(public w: number, public h: number) {
    this.px = new Array(w * h).fill(null);
    this.mat = new Array(w * h).fill(null);
  }
  put(x: number, y: number, c: RGBA, m: string | null = null) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.px[y * this.w + x] = c;
    this.mat[y * this.w + x] = m;
  }
  rect(x: number, y: number, w: number, h: number, c: RGBA, m: string | null = null) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(x + i, y + j, c, m);
  }
  ell(cx: number, cy: number, rx: number, ry: number, c: RGBA, m: string | null = null) {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.put(x, y, c, m);
  }
  matAt(x: number, y: number) {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.mat[y * this.w + x];
  }
  shade() {
    const out = this.px.slice();
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const m = this.matAt(x, y);
        if (!m) continue;
        const same = (dx: number, dy: number) => this.matAt(x + dx, y + dy) === m;
        const base = this.px[y * this.w + x]!;
        if (!same(1, 0) || !same(2, 0) || !same(0, 1)) out[y * this.w + x] = mix(base, [40, 20, 40], 0.28);
        else if (!same(-1, 0) || !same(0, -1)) out[y * this.w + x] = mix(base, [255, 250, 230], 0.3);
      }
    this.px = out;
  }
  outline() {
    const add: [number, number, RGBA][] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.px[y * this.w + x]) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) continue;
          const c = this.px[yy * this.w + xx];
          if (c && c[3] === 255) {
            add.push([x, y, mix(c, INK, 0.72)]);
            break;
          }
        }
      }
    for (const [x, y, c] of add) this.px[y * this.w + x] = c;
  }
  toCanvas(): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(this.w, this.h);
    this.px.forEach((c, i) => {
      if (!c) return;
      img.data.set(c, i * 4);
    });
    ctx.putImageData(img, 0, 0);
    return cv;
  }
}

function glassAt(g: Grid, x: number, y: number, w = 5, h = 6, full = true) {
  g.rect(x, y, w, h, GLASS);
  if (full) {
    // narrow glasses show tea edge to edge, wider ones keep a glass rim
    const inset = w <= 3 ? 0 : 1;
    g.rect(x + inset, y + 2, w - 2 * inset, h - 2 - inset, TEA);
    g.put(x + inset, y + 2, TEA_HI);
  }
  g.rect(x, y, w, 1, WHITE);
}

// ---------------------------------------------------------------- Uncle Abdo
export type SayedArm = 'down' | 'wave1' | 'wave2' | 'carry' | 'pour' | 'stir';
export interface SayedPose {
  leg: 0 | 1 | 2;
  arm: SayedArm;
  blink?: boolean;
  mouth?: 'smile' | 'open';
  glass?: boolean;
  eyes?: 'open' | 'closed' | 'wide';
}
export const SAYED_W = 30;
export const SAYED_H = 44;

export function drawSayed(p: SayedPose): Grid {
  const g = new Grid(SAYED_W, SAYED_H);
  const SK = hex('#C98A52'), GAL = hex('#A9C3D6'), HAIR = hex('#1E1A18'), SLIP = hex('#6B4226');
  const lx = p.leg === 1 ? 8 : 9, rx = p.leg === 2 ? 16 : 15;
  const ly = p.leg === 2 ? 35 : 36, ry = p.leg === 1 ? 35 : 36;
  g.rect(lx, ly, 3, 5, SK, 'legL');
  g.rect(rx, ry, 3, 5, SK, 'legR');
  g.rect(lx - 2, ly + 4, 6, 2, SLIP, 'slipL');
  g.rect(rx - 1, ry + 4, 6, 2, SLIP, 'slipR');
  for (let y = 17; y < 38; y++) {
    const t = (y - 17) / 20;
    const hw = 6.5 + t * 2.5 + (t < 0.85 ? 1.5 * Math.sin(t * Math.PI) : 0);
    for (let x = 0; x < SAYED_W; x++) if (Math.abs(x + 0.5 - 13.5) <= hw) g.put(x, y, GAL, 'gal');
  }
  g.rect(3, 19, 4, 12, GAL, 'arm');
  g.ell(5, 32, 2.2, 2.2, SK, 'hand');
  let hand: [number, number] = [22, 32];
  switch (p.arm) {
    case 'down':
      g.rect(20, 19, 4, 12, GAL, 'arm2');
      hand = [22, 32];
      break;
    case 'wave1':
    case 'pour':
      g.rect(20, 12, 4, 9, GAL, 'arm2');
      hand = [22, 11];
      break;
    case 'wave2':
      g.rect(21, 10, 4, 10, GAL, 'arm2');
      hand = [24.5, 9];
      break;
    case 'carry':
      g.rect(20, 19, 4, 6, GAL, 'arm2');
      g.rect(22, 23, 5, 3, GAL, 'arm2');
      hand = [26.5, 24.5];
      break;
    case 'stir':
      g.rect(20, 19, 4, 5, GAL, 'arm2');
      g.rect(22, 21, 5, 3, GAL, 'arm2');
      hand = [27, 21.5];
      break;
  }
  g.ell(hand[0], hand[1], 2.3, 2.3, SK, 'hand2');
  g.rect(11, 15, 5, 3, SK, 'neck');
  g.ell(13.5, 9.5, 7.2, 8, SK, 'skin');
  g.ell(6.2, 10, 1.4, 2, SK, 'ear');
  g.ell(20.8, 10, 1.4, 2, SK, 'ear2');
  for (let y = 0; y < 9; y++)
    for (let x = 0; x < SAYED_W; x++)
      if (g.matAt(x, y) === 'skin' && (y < 5 || (y < 8 && (x < 8 || x > 19)))) g.put(x, y, HAIR, 'hair');
  g.shade();

  if (p.glass) {
    if (p.arm === 'pour' || p.arm === 'wave1') glassAt(g, 20, 3, 5, 7);
    else if (p.arm === 'carry') glassAt(g, 24, 17, 5, 6);
    g.ell(hand[0], hand[1], 2.3, 2.3, SK);
  }
  if (p.arm === 'stir') {
    g.rect(27, 15, 1, 5, hex('#C4C8CC'));
  }
  // face
  const eyes = p.eyes ?? (p.blink ? 'closed' : 'open');
  for (const x of [9, 10, 11]) g.put(x, eyes === 'wide' ? 6 : 7, DARK);
  for (const x of [16, 17, 18]) g.put(x, eyes === 'wide' ? 6 : 7, DARK);
  if (eyes === 'closed') {
    for (const x of [10, 11]) g.put(x, 10, DARK);
    for (const x of [16, 17]) g.put(x, 10, DARK);
  } else {
    g.put(10, 9, WHITE); g.put(11, 9, DARK); g.put(11, 10, DARK);
    g.put(17, 9, WHITE); g.put(16, 9, DARK); g.put(16, 10, DARK);
    if (eyes === 'wide') { g.put(10, 10, WHITE); g.put(17, 10, WHITE); }
  }
  g.put(13, 11, mix(SK, INK, 0.3)); g.put(14, 12, mix(SK, INK, 0.3)); g.put(13, 12, mix(SK, WHITE, 0.2));
  g.put(9, 12, hex('#D9785A')); g.put(18, 12, hex('#D9785A'));
  for (let x = 10; x < 18; x++) if (x !== 13 && x !== 14) g.put(x, 12, DARK);
  for (let x = 9; x < 19; x++) g.put(x, 13, DARK);
  for (const x of [8, 9, 10, 11, 16, 17, 18, 19]) g.put(x, 14, DARK);
  g.put(8, 15, DARK); g.put(19, 15, DARK);
  if (p.mouth === 'open') {
    g.rect(12, 15, 3, 2, LIP_D);
  } else {
    g.put(12, 15, LIP); g.put(13, 15, LIP); g.put(14, 15, LIP); g.put(13, 16, LIP_D);
  }
  const GD = mix(GAL, INK, 0.35);
  for (const [x, y] of [[13, 17], [13, 18], [13, 19], [12, 18], [14, 18]]) g.put(x, y, GD);
  for (const y of [22, 25]) g.put(13, y, hex('#F2F2EA'));
  for (let x = 0; x < SAYED_W; x++) if (g.matAt(x, 37) === 'gal') g.put(x, 37, mix(GAL, INK, 0.3), 'gal');
  g.outline();
  return g;
}

// ---------------------------------------------------------------- Person (you and teammates)
export type PersonArm = 'down' | 'hold' | 'drink' | 'up' | 'wave';
export interface PersonPose {
  leg: 0 | 1 | 2;
  arm: PersonArm;
  eyes?: 'open' | 'closed' | 'wide';
  mouth?: 'smile' | 'open' | 'flat';
  glass?: boolean;
}
export const PERSON_W = 24;
export const PERSON_H = 40;

export function drawPerson(a: AvatarConfig, p: PersonPose): Grid {
  const g = new Grid(PERSON_W, PERSON_H);
  const female = a.gender === 'female';
  const beard = a.beard && !female;
  const HA = hex(a.hair), SK = hex(a.skin), SH = hex(a.shirt), PA = hex(a.pants), SO = hex(a.shoes);
  const ll = p.leg === 2 ? 1 : 0, rl = p.leg === 1 ? 1 : 0;
  g.rect(7, 27, 4, 10 - ll, PA, 'leg');
  g.rect(13, 27, 4, 10 - rl, PA, 'leg2');
  g.rect(6, 36 - ll, 5, 2, SO, 'shoe');
  g.rect(13, 36 - rl, 6, 2, SO, 'shoe2');
  for (let y = 16; y < 28; y++) {
    // a slightly narrower waist for female characters
    const hw = female && y >= 21 && y < 25 ? 4.6 : y < 26 ? 6 : 5.5;
    for (let x = 0; x < PERSON_W; x++) if (Math.abs(x + 0.5 - 12) <= hw) g.put(x, y, SH, 'shirt');
  }
  if (p.arm === 'up') {
    g.rect(3, 8, 3, 9, SH, 'arm');
    g.ell(4.5, 7, 2, 2, SK, 'hand');
  } else {
    g.rect(3, 17, 3, 9, SH, 'arm');
    g.ell(4.5, 27, 2, 2, SK, 'hand');
  }
  let hand: [number, number] = [19.5, 27];
  switch (p.arm) {
    case 'down':
      g.rect(18, 17, 3, 9, SH, 'arm2');
      break;
    case 'hold':
      g.rect(18, 17, 3, 5, SH, 'arm2');
      hand = [18.5, 22];
      break;
    case 'drink':
      g.rect(18, 15, 3, 5, SH, 'arm2');
      hand = [17, 14];
      break;
    case 'up':
    case 'wave':
      g.rect(18, 8, 3, 9, SH, 'arm2');
      hand = [19.5, 7];
      break;
  }
  g.ell(hand[0], hand[1], 2, 2, SK, 'hand2');
  g.rect(10, 14, 4, 3, SK, 'neck');
  g.ell(12, 8.5, 6.6, 7.4, SK, 'skin');
  if (a.hairStyle !== 'bald') {
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < PERSON_W; x++)
        if (g.matAt(x, y) === 'skin' && (y < 5 || (y < 7 && (x < 7 || x > 17)))) g.put(x, y, HA, 'hair');
    g.ell(12, 3.2, 7, 3.6, HA, 'hair');
  } else {
    for (let y = 5; y < 9; y++) { g.put(5, y, HA, 'hair'); g.put(18, y, HA, 'hair'); }
  }
  if (a.hairStyle === 'long') {
    g.rect(4, 4, 3, 13, HA, 'hairL');
    g.rect(17, 4, 3, 13, HA, 'hairR');
  }
  if (a.hairStyle === 'curly') {
    for (const [cx, cy] of [[7, 3], [10, 1.5], [14, 1.5], [17, 3], [5.5, 6], [18.5, 6]]) g.ell(cx, cy, 2.6, 2.6, HA, 'hair');
  }
  g.shade();
  // face
  const eyes = p.eyes ?? 'open';
  if (eyes === 'closed') {
    g.put(8, 9, DARK); g.put(9, 9, DARK); g.put(14, 9, DARK); g.put(15, 9, DARK);
  } else {
    g.put(8, 8, WHITE); g.put(9, 8, DARK); g.put(9, 9, DARK);
    g.put(15, 8, WHITE); g.put(14, 8, DARK); g.put(14, 9, DARK);
    if (eyes === 'wide') {
      g.put(8, 9, WHITE); g.put(15, 9, WHITE);
      for (const x of [8, 9, 14, 15]) g.put(x, 6, mix(HA, INK, 0.3));
    }
  }
  if (beard) {
    const BD = mix(HA, INK, 0.1);
    for (let y = 11; y < 15; y++) for (let x = 6; x < 18; x++) if (g.matAt(x, y) === 'skin') g.put(x, y, BD, 'skin');
  }
  const mouth = p.mouth ?? 'smile';
  const lip = beard ? hex('#E8B48A') : female ? hex('#B8475A') : LIP;
  if (p.arm !== 'drink') {
    if (mouth === 'open') g.rect(11, 12, 2, 2, LIP_D);
    else if (mouth === 'flat') { g.put(11, 12, lip); g.put(12, 12, lip); }
    else { g.put(10, 12, lip); g.put(11, 13, lip); g.put(12, 13, lip); g.put(13, 12, lip); }
  }
  if (a.glasses) {
    const G = hex('#2C2C2A');
    for (let x = 7; x < 11; x++) { g.put(x, 7, G); g.put(x, 10, G); }
    for (let x = 13; x < 17; x++) { g.put(x, 7, G); g.put(x, 10, G); }
    for (const y of [8, 9]) { g.put(7, y, G); g.put(10, y, G); g.put(13, y, G); g.put(16, y, G); }
    g.put(11, 8, G); g.put(12, 8, G);
  }
  if (female) {
    // lashes at the outer corners, and a little hair clip in the shirt color
    g.put(7, 8, DARK);
    g.put(16, 8, DARK);
    if (a.hairStyle !== 'bald') {
      const clip = mix(SH, WHITE, 0.15);
      g.rect(15, 2, 3, 2, clip);
      g.put(16, 2, mix(SH, WHITE, 0.5));
    }
  }
  if (!beard) {
    g.put(7, 11, mix(SK, hex('#E06A5A'), 0.4));
    g.put(16, 11, mix(SK, hex('#E06A5A'), 0.4));
  }
  if (p.glass) {
    if (p.arm === 'hold') glassAt(g, 17, 16, 5, 6);
    if (p.arm === 'drink') glassAt(g, 12, 9, 4, 5);
    g.ell(hand[0], hand[1], 2, 2, SK);
  }
  g.outline();
  return g;
}

// ---------------------------------------------------------------- Tea cart
export const CART_W = 56;
export const CART_H = 40;
/** Hit boxes in cart pixels, for clicking the props. */
export const CART_PARTS = {
  kettle: { x: 3, y: 0, w: 13, h: 13 },
  stove: { x: 3, y: 12, w: 11, h: 7 },
  glasses: { x: 16, y: 11, w: 15, h: 8 },
  sugar: { x: 30, y: 7, w: 7, h: 12 },
  mint: { x: 37, y: 10, w: 10, h: 8 },
  wheels: { x: 2, y: 28, w: 52, h: 12 },
};

export function drawCart(glasses = 3): Grid {
  const g = new Grid(CART_W, CART_H);
  const WOOD = hex('#9A6234'), DW = hex('#6E4220'), TOP = hex('#7A4A24'), STEEL = hex('#B9BEC2');
  g.rect(2, 18, 48, 3, TOP, 'top');
  g.rect(3, 21, 46, 11, WOOD, 'box');
  g.rect(49, 18, 6, 2, TOP, 'handle');
  g.rect(4, 13, 10, 5, hex('#3E3B39'), 'stove');
  g.rect(4, 4, 9, 9, STEEL, 'kettle');
  g.ell(8.5, 5, 4.5, 2.5, STEEL, 'kettle');
  g.rect(13, 6, 3, 2, STEEL, 'spout');
  g.rect(7, 1, 3, 2, hex('#8D9296'), 'lid');
  g.rect(31, 10, 5, 8, hex('#F1EFE8'), 'jar');
  g.rect(31, 8, 5, 2, hex('#D85A30'), 'jarlid');
  g.ell(42, 14, 4.2, 3.5, hex('#5E9A2C'), 'mint');
  g.ell(8, 34, 5, 5, hex('#3A2A1E'), 'wheel');
  g.ell(43, 34, 5, 5, hex('#3A2A1E'), 'wheel2');
  g.shade();
  for (let x = 3; x < 49; x++) { g.put(x, 24, DW); g.put(x, 28, DW); }
  for (const [x, y] of [[12, 22], [30, 26], [20, 30], [40, 22]]) g.put(x, y, DW);
  for (const x of [3, 48]) for (let y = 21; y < 32; y++) g.put(x, y, DW);
  [17, 22, 27].slice(0, Math.max(0, Math.min(3, glasses))).forEach((gx) => glassAt(g, gx, 12, 3, 6));
  g.put(6, 6, WHITE); g.put(6, 7, WHITE);
  g.put(41, 12, hex('#8CC84B')); g.put(43, 13, hex('#8CC84B'));
  g.outline();
  return g;
}

/** Spokes are drawn separately so the wheels can spin. */
export function drawWheel(angle: number): Grid {
  const g = new Grid(11, 11);
  const S = hex('#6E5A4A');
  for (let r = 1; r <= 3; r++) {
    for (const a of [angle, angle + Math.PI / 2]) {
      g.put(5 + Math.round(Math.cos(a) * r), 5 + Math.round(Math.sin(a) * r), S);
      g.put(5 - Math.round(Math.cos(a) * r), 5 - Math.round(Math.sin(a) * r), S);
    }
  }
  g.put(5, 5, hex('#C4C8CC'));
  return g;
}

/** Tiny 6x6 icons for the drink menu. */
export function drawCup(color: string): Grid {
  const g = new Grid(8, 9);
  g.rect(1, 1, 6, 7, GLASS);
  g.rect(2, 3, 4, 4, hex(color));
  g.rect(1, 1, 6, 1, WHITE);
  g.outline();
  return g;
}
