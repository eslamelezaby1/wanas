import { drawCart, drawCup, drawPerson, drawSayed, drawWheel, CART_H, CART_PARTS, CART_W, PERSON_H, PERSON_W, SAYED_H, SAYED_W, type Grid, type PersonArm, type SayedArm } from './sprites';
import { sfx, setSoundEnabled } from './sound';
import { Dialogue, dayPart, type LineKind } from '../shared/dialogue';
import { DEFAULT_SETTINGS, DRINK_LABELS, DRINKS, PRESET_MESSAGES, type AvatarConfig, type Drink, type OverlayEvent, type Peer, type Settings } from '../shared/types';


// ------------------------------------------------------------------ setup
const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const menuEl = document.getElementById('menu') as HTMLDivElement;
const moreEl = document.getElementById('more') as HTMLButtonElement;
let W = 0, H = 0, DPR = 1;
let settings: Settings = DEFAULT_SETTINGS;
let S = 3; // size of one art pixel on screen
const talk = new Dialogue();

function resize() {
  DPR = window.devicePixelRatio || 1;
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  layoutHome();
  wake();
}
const ground = () => H - 4;

// ------------------------------------------------------------------ sprite cache
const cache = new Map<string, { cv: HTMLCanvasElement; alpha: Uint8ClampedArray; w: number; h: number }>();
function sprite(key: string, make: () => Grid) {
  let s = cache.get(key);
  if (!s) {
    const g = make();
    const cv = g.toCanvas();
    const alpha = new Uint8ClampedArray(g.w * g.h);
    g.px.forEach((c, i) => (alpha[i] = c ? c[3] : 0));
    s = { cv, alpha, w: g.w, h: g.h };
    if (cache.size > 400) cache.clear();
    cache.set(key, s);
  }
  return s;
}

// ------------------------------------------------------------------ actors
interface Bubble {
  text: string;
  until: number;
}
interface Actor {
  id: string;
  kind: 'sayed' | 'person';
  avatar?: AvatarConfig;
  name: string;
  x: number;
  y: number;
  vy: number;
  facing: 1 | -1;
  target: number | null;
  arrive?: () => void;
  speed: number;
  legT: number;
  arm: SayedArm | PersonArm;
  glass: boolean;
  eyes: 'open' | 'closed' | 'wide';
  blinkAt: number;
  waveUntil: number;
  talkUntil: number;
  bubble: Bubble | null;
  dragging: boolean;
  falling: boolean;
  asleep: boolean;
  dim: number;
  lastActive: number;
  peer?: Peer;
}

function makeActor(id: string, kind: Actor['kind'], name: string, avatar?: AvatarConfig): Actor {
  return {
    id, kind, name, avatar, x: 0, y: 0, vy: 0, facing: 1, target: null, speed: 70, legT: 0,
    arm: 'down', glass: false, eyes: 'open', blinkAt: Date.now() + 2000 + Math.random() * 3000,
    waveUntil: 0, talkUntil: 0, bubble: null, dragging: false, falling: false, asleep: false, dim: 1, lastActive: 0,
  };
}

const sayed = makeActor('sayed', 'sayed', 'عم عبده');
const me = makeActor('me', 'person', '', DEFAULT_SETTINGS.avatar);
const team = new Map<string, Actor>();
const cart = { x: 0, glasses: 3, wheelA: 0, wheelSpinUntil: 0, flameUntil: 0, mintUntil: 0 };
let sayedBusy = false;
let userIdle = false;
let hiddenPeers: Actor[] = [];

function actorSize(a: Actor) {
  return a.kind === 'sayed' ? { w: SAYED_W, h: SAYED_H } : { w: PERSON_W, h: PERSON_H };
}

function poseOf(a: Actor) {
  const now = Date.now();
  const moving = a.target !== null || a.dragging;
  const leg = moving ? ((Math.floor(a.legT / (a.dragging ? 0.12 : 0.16)) % 2) + 1) as 1 | 2 : 0;
  let arm = a.arm;
  if (a.waveUntil > now) arm = a.kind === 'sayed' ? (Math.floor(now / 250) % 2 ? 'wave1' : 'wave2') : (Math.floor(now / 250) % 2 ? 'wave' : 'up');
  if (a.dragging && a.kind === 'person') arm = 'up';
  const blinking = a.blinkAt < now && now - a.blinkAt < 140;
  const eyes = a.dragging ? 'wide' : a.asleep ? 'closed' : blinking ? 'closed' : a.eyes;
  const talking = a.talkUntil > now && !a.asleep;
  const mouth = a.dragging ? 'open' : talking && Math.floor(now / 150) % 2 ? 'open' : 'smile';
  return { leg, arm, eyes, mouth, glass: a.glass } as const;
}

function spriteOf(a: Actor) {
  const p = poseOf(a);
  if (a.kind === 'sayed') {
    const key = 's|' + JSON.stringify(p);
    return sprite(key, () => drawSayed({ ...p, arm: p.arm as SayedArm, mouth: p.mouth === 'open' ? 'open' : 'smile' }));
  }
  const key = 'p|' + JSON.stringify(a.avatar) + JSON.stringify(p);
  return sprite(key, () => drawPerson(a.avatar!, { ...p, arm: p.arm as PersonArm }));
}

/** Sayed's body is not centered in his sprite (the raised arm sticks out), so mirror the offset. */
function sayedLeft() {
  return sayed.x - (sayed.facing === -1 ? SAYED_W - 13.5 : 13.5) * S;
}

// ------------------------------------------------------------------ layout
const cartW = () => CART_W * S;
function sayedHome() {
  return cart.x + cartW() + 10 * S;
}
function layoutHome() {
  S = settings.scale;
  const cx = settings.positions.cartX;
  cart.x = cx === null ? Math.round(W * 0.03) : Math.round(cx * W);
  cart.x = Math.max(0, Math.min(W - cartW(), cart.x));
  if (!sayedBusy && !sayed.dragging) {
    sayed.x = sayedHome();
    sayed.y = ground();
  }
  const mx = settings.positions.meX;
  if (!me.dragging) {
    me.x = mx === null ? sayedHome() + 38 * S : Math.round(mx * W);
    me.x = Math.max(PERSON_W * S, Math.min(W - PERSON_W * S, me.x));
    me.y = ground();
  }
  layoutTeam(true);
}

function layoutTeam(snap = false) {
  const peers = [...team.values()].sort((a, b) => b.lastActive - a.lastActive || Number(b.peer!.online) - Number(a.peer!.online) || a.name.localeCompare(b.name));
  const gap = 34 * S;
  let x = me.x + gap;
  const room = W - 20 * S;
  hiddenPeers = [];
  for (const a of peers) {
    if (!settings.showTeam) {
      hiddenPeers.push(a);
      continue;
    }
    if (x > room) {
      // no space on the right, try the left of the cart
      hiddenPeers.push(a);
      continue;
    }
    if (snap || a.x === 0) a.x = x;
    else if (Math.abs(a.x - x) > 2 && !a.dragging) walkTo(a, x);
    a.y = ground();
    x += gap;
  }
  if (hiddenPeers.length) {
    moreEl.style.display = 'block';
    moreEl.textContent = '+' + hiddenPeers.length;
    moreEl.style.left = Math.min(W - 60, x - gap / 2) + 'px';
    moreEl.style.top = ground() - 22 * S + 'px';
  } else moreEl.style.display = 'none';
}

function savePositions() {
  window.amm.savePositions({ cartX: cart.x / W, meX: me.x / W });
  settings.positions = { cartX: cart.x / W, meX: me.x / W };
}

// ------------------------------------------------------------------ movement and scripting
function walkTo(a: Actor, x: number): Promise<void> {
  return new Promise((res) => {
    a.arrive?.();
    a.target = x;
    a.facing = x < a.x ? -1 : 1;
    a.arrive = res;
    wake();
  });
}
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function say(a: Actor, text: string, ms = 4500) {
  if (!settings.dialogue && a.kind === 'sayed') return;
  a.bubble = { text, until: Date.now() + ms };
  a.talkUntil = Date.now() + Math.min(1600, 300 + text.length * 45);
  wake();
}
function sayLine(a: Actor, kind: LineKind, vars: Record<string, string> = {}, ms?: number) {
  say(a, talk.pick(kind, vars), ms);
}

const drinkLog: number[] = [];
type From = { id: string; name: string };

/**
 * Uncle Abdo makes a drink at the cart and carries it to whoever it's for: you, or the
 * teammate you're sending it to. That person then drinks it on screen.
 */
async function serve(drink: Drink, to: Actor, from?: From) {
  sayedBusy = true;
  sayed.bubble = null;
  try {
    if (to === me) {
      const now = Date.now();
      while (drinkLog.length && now - drinkLog[0] > 60 * 60 * 1000) drinkLog.shift();
      drinkLog.push(now);
      if (from) sayLine(sayed, 'fromTeammate', { name: from.name, drink: DRINK_LABELS[drink] });
      else if (drinkLog.length >= 4) sayLine(sayed, 'tooMuch');
      else sayLine(sayed, 'ordering');
    }
    await walkTo(sayed, cart.x + cartW() + 6 * S);
    sayed.facing = -1;
    sayed.arm = 'stir';
    sfx.stir();
    puff(cart.x + 9 * S, ground() - CART_H * S + 2 * S, 10);
    cart.flameUntil = Date.now() + 2500;
    await wait(1400);
    cart.glasses = Math.max(0, cart.glasses - 1);
    sayed.arm = 'pour';
    sayed.glass = true;
    sfx.pour();
    await wait(900);
    sfx.clink();
    sayed.arm = 'carry';
    // the person may have moved while the tea was being made, so aim at where they stand now
    const side = to.x > sayed.x ? -1 : 1;
    sayed.facing = side === -1 ? 1 : -1;
    await walkTo(sayed, to.x + side * 25 * S);
    sayed.facing = to.x > sayed.x ? 1 : -1;
    sayed.glass = false;
    sayed.arm = 'down';
    to.asleep = false;
    to.glass = true;
    to.arm = 'hold';
    to.facing = to.x > sayed.x ? -1 : 1;
    sfx.clink();
    if (to === me) sayLine(sayed, 'serving');
    await wait(900);
    const back = walkTo(sayed, sayedHome());
    drinkUp(to, drink, from);
    await back;
    sayed.facing = 1;
  } finally {
    sayedBusy = false;
    const next = queue.shift();
    if (next) serve(next.drink, next.to, next.from);
  }
}
const queue: { drink: Drink; to: Actor; from?: From }[] = [];
function order(drink: Drink, to: Actor = me, from?: From) {
  if (sayedBusy) queue.push({ drink, to, from });
  else serve(drink, to, from);
}

/** A few sips, eyes closed on each one so it reads as enjoying it, then the glass goes back. */
async function drinkUp(a: Actor, drink: Drink, from?: From) {
  for (let i = 0; i < 4; i++) {
    await wait(1100);
    a.arm = 'drink';
    a.eyes = 'closed';
    if (a === me) sfx.sip();
    wake();
    await wait(900);
    a.arm = 'hold';
    a.eyes = 'open';
    wake();
  }
  a.glass = false;
  a.arm = 'down';
  if (a !== me) a.asleep = !a.peer?.online;
  cart.glasses = 3;
  if (from) window.amm.sendDrank(from.id, drink);
  wake();
}

// ------------------------------------------------------------------ particles
interface P { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; size: number; ambient?: boolean }
const parts: P[] = [];
function puff(x: number, y: number, n = 4, ambient = false) {
  for (let i = 0; i < n; i++)
    parts.push({ x: x + (Math.random() - 0.5) * 4 * S, y, vx: (Math.random() - 0.5) * 10, vy: -18 - Math.random() * 18, life: 0, max: 1.2 + Math.random() * 0.8, c: 'rgba(255,255,255,0.85)', size: S, ambient });
  if (!ambient) wake();
}

// ------------------------------------------------------------------ drawing
function drawSprite(s: ReturnType<typeof sprite>, x: number, y: number, flip: boolean, alpha = 1) {
  ctx.globalAlpha = alpha;
  if (flip) {
    ctx.save();
    ctx.translate(x + s.w * S, y);
    ctx.scale(-1, 1);
    ctx.drawImage(s.cv, 0, 0, s.w * S, s.h * S);
    ctx.restore();
  } else ctx.drawImage(s.cv, x, y, s.w * S, s.h * S);
  ctx.globalAlpha = 1;
}

function shadow(cx: number, w: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(cx, ground() - S * 0.5, w / 2, S * 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
}

const FONT = '600 15px "Geeza Pro", "Segoe UI", Tahoma, system-ui, sans-serif';
/** Splits a message into at most three lines that fit the bubble. */
function wrap(text: string, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const tryLine = line ? line + ' ' + w : w;
    if (ctx.measureText(tryLine).width <= maxW || !line) line = tryLine;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  if (lines.length > 3) {
    lines.length = 3;
    lines[2] = lines[2] + '…';
  }
  return lines;
}

function drawBubble(a: Actor, s: { w: number; h: number }) {
  if (!a.bubble) return;
  if (a.bubble.until < Date.now()) {
    a.bubble = null;
    return;
  }
  ctx.font = FONT;
  ctx.direction = 'rtl';
  const lines = wrap(a.bubble.text, 240);
  const tw = Math.ceil(Math.max(...lines.map((l) => ctx.measureText(l).width)));
  const lh = 21;
  const bw = tw + 24, bh = 9 + lines.length * lh;
  const top = Math.max(4, a.y - s.h * S - bh - 12);
  let left = a.x - bw / 2;
  left = Math.max(4, Math.min(W - bw - 4, left));
  const r = 2;
  // pixel style: dark frame, white fill, notched corners
  ctx.fillStyle = '#3C322E';
  ctx.fillRect(left + r, top, bw - 2 * r, bh);
  ctx.fillRect(left, top + r, bw, bh - 2 * r);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(left + r, top + r, bw - 2 * r, bh - 2 * r);
  const tx = Math.max(left + 10, Math.min(left + bw - 18, a.x - 4));
  ctx.fillStyle = '#3C322E';
  ctx.fillRect(tx, top + bh, 8, 2);
  ctx.fillRect(tx + 2, top + bh + 2, 4, 2);
  ctx.fillRect(tx + 3, top + bh + 4, 2, 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(tx + 2, top + bh - 2, 4, 3);
  ctx.fillRect(tx + 3, top + bh, 2, 3);
  ctx.fillStyle = '#2C2C2A';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  lines.forEach((l, i) => ctx.fillText(l, left + bw / 2, top + 5 + lh * i + lh / 2 + 1));
}

function drawZ(x: number, y: number, t: number) {
  ctx.fillStyle = 'rgba(70,68,64,0.8)';
  for (let k = 0; k < 2; k++) {
    const p = ((t / 1400 + k * 0.5) % 1);
    const zx = x + k * 4 * S + p * 3 * S, zy = y - p * 10 * S;
    const z = Math.max(1, Math.round(S * 0.9));
    ctx.globalAlpha = 1 - p;
    ctx.fillRect(zx, zy, 4 * z, z);
    ctx.fillRect(zx + 2 * z, zy + z, z, z);
    ctx.fillRect(zx + z, zy + 2 * z, z, z);
    ctx.fillRect(zx, zy + 3 * z, 4 * z, z);
  }
  ctx.globalAlpha = 1;
}

function draw(now: number) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H);

  if (settings.showSayed) {
    // cart
    const cs = sprite('cart|' + cart.glasses, () => drawCart(cart.glasses));
    const cy = ground() - CART_H * S;
    shadow(cart.x + cartW() / 2 - 2 * S, cartW() * 0.9);
    drawSprite(cs, cart.x, cy, false);
    const wa = Math.round(cart.wheelA / (Math.PI / 8));
    const ws = sprite('wheel|' + wa, () => drawWheel(wa * (Math.PI / 8)));
    drawSprite(ws, cart.x + 3 * S, cy + 29 * S, false);
    drawSprite(ws, cart.x + 38 * S, cy + 29 * S, false);
    // flame
    const big = cart.flameUntil > now;
    const flick = Math.floor(now / 120) % 2;
    ctx.fillStyle = flick ? '#F7B32B' : '#E2522E';
    for (const fx of [5, 7, 9, 11]) {
      const h = (big ? 3 : 1) + ((fx + Math.floor(now / 90)) % 2);
      ctx.fillRect(cart.x + fx * S, cy + (13 - h) * S, S, h * S);
    }
    // mint wiggle
    if (cart.mintUntil > now) {
      ctx.fillStyle = '#8CC84B';
      const o = Math.sin(now / 50) * S;
      ctx.fillRect(cart.x + 40 * S + o, cy + 9 * S, S, S);
      ctx.fillRect(cart.x + 44 * S - o, cy + 10 * S, S, S);
    }
  }

  for (const a of [me, ...team.values()]) {
    if (a !== me && (hiddenPeers.includes(a) || !settings.showTeam)) continue;
    const s = spriteOf(a);
    if (!a.dragging && !a.falling) shadow(a.x, 16 * S);
    drawSprite(s, a.x - (s.w * S) / 2, a.y - s.h * S, a.facing === -1, a.dim);
    if (a.asleep) drawZ(a.x + 8 * S, a.y - s.h * S + 2 * S, now);
    if (a !== me && a.peer) nameTag(a);
  }

  // Uncle Abdo is drawn after the others so he walks in front of them when delivering
  if (settings.showSayed) {
    const ss = spriteOf(sayed);
    if (!sayed.dragging && !sayed.falling) shadow(sayed.x, 18 * S);
    drawSprite(ss, sayedLeft(), sayed.y - ss.h * S, sayed.facing === -1);
  }

  // particles
  for (const p of parts) {
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.max) * 0.8;
    ctx.fillStyle = p.c;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // bubbles on top of everything
  if (settings.showSayed) drawBubble(sayed, { w: SAYED_W, h: SAYED_H });
  for (const a of [me, ...team.values()]) if (!hiddenPeers.includes(a)) drawBubble(a, actorSize(a));
}

function nameTag(a: Actor) {
  if (hoverId !== a.id) return;
  ctx.font = '500 12px "Geeza Pro", "Segoe UI", Tahoma, system-ui';
  ctx.direction = 'rtl';
  const t = a.peer!.online ? a.name : a.name + ' (مش فاتح)';
  const w = ctx.measureText(t).width + 12;
  ctx.fillStyle = 'rgba(44,40,38,0.85)';
  ctx.fillRect(a.x - w / 2, a.y - PERSON_H * S - 22, w, 18);
  ctx.fillStyle = '#F1EFE8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t, a.x, a.y - PERSON_H * S - 13);
}

// ------------------------------------------------------------------ update loop
let last = performance.now();
let timer: number | null = null;
let busyUntil = 0;
function wake() {
  busyUntil = Math.max(busyUntil, performance.now() + 1500);
  if (timer === null) schedule(0);
}
function schedule(ms: number) {
  timer = window.setTimeout(() => {
    timer = null;
    frame();
  }, ms);
}

function step(a: Actor, dt: number) {
  if (a.dragging) {
    a.legT += dt;
    return;
  }
  if (a.falling) {
    a.vy += 1800 * dt;
    a.y += a.vy * dt;
    if (a.y >= ground()) {
      a.y = ground();
      if (a.vy > 300) {
        a.vy = -a.vy * 0.25;
        sfx.step();
      } else {
        a.vy = 0;
        a.falling = false;
        a.eyes = 'open';
      }
    }
    return;
  }
  if (a.target !== null) {
    const d = a.target - a.x;
    const v = a.speed * (S / 3) * dt;
    a.legT += dt;
    if (Math.floor(a.legT / 0.32) !== Math.floor((a.legT - dt) / 0.32) && a === sayed) sfx.step();
    if (Math.abs(d) <= v) {
      a.x = a.target;
      a.target = null;
      a.legT = 0;
      const r = a.arrive;
      a.arrive = undefined;
      r?.();
    } else {
      a.x += Math.sign(d) * v;
      a.facing = d < 0 ? -1 : 1;
    }
  }
  const now = Date.now();
  if (a.blinkAt + 140 < now) a.blinkAt = now + 2500 + Math.random() * 4000;
}

function frame() {
  const t = performance.now();
  const dt = Math.min(0.25, (t - last) / 1000);
  last = t;
  const now = Date.now();
  for (const a of [sayed, me, ...team.values()]) step(a, dt);
  if (cart.wheelSpinUntil > now) cart.wheelA += dt * 9;
  for (const p of parts) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life > parts[i].max) parts.splice(i, 1);
  // gentle steam from the kettle and from a full glass
  if (settings.showSayed && Math.random() < dt * 1.2) puff(cart.x + 10 * S, ground() - CART_H * S - 1 * S, 1, true);
  for (const a of [me, ...team.values()]) if (a.glass && !hiddenPeers.includes(a) && Math.random() < dt * 2) puff(a.x + a.facing * 7 * S, a.y - 26 * S, 1, true);
  draw(now);

  const animating =
    parts.some((p) => !p.ambient) ||
    [sayed, me, ...team.values()].some((a) => a.target !== null || a.dragging || a.falling || a.waveUntil > now || a.talkUntil > now) ||
    cart.wheelSpinUntil > now ||
    cart.flameUntil > now ||
    cart.mintUntil > now ||
    t < busyUntil;
  if (document.visibilityState === 'hidden') return;
  // full speed only while something moves; otherwise a slow tick for blinking, steam and the flame
  schedule(animating ? 33 : 160);
}
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && wake());

// ------------------------------------------------------------------ hit testing and mouse
function hitActor(a: Actor, mx: number, my: number) {
  const s = spriteOf(a);
  const left = a.kind === 'sayed' ? sayedLeft() : a.x - (s.w * S) / 2;
  let px = Math.floor((mx - left) / S);
  const py = Math.floor((my - (a.y - s.h * S)) / S);
  if (a.facing === -1) px = s.w - 1 - px;
  if (px < 0 || py < 0 || px >= s.w || py >= s.h) return false;
  return s.alpha[py * s.w + px] > 0;
}
function hitCart(mx: number, my: number): keyof typeof CART_PARTS | 'body' | null {
  if (!settings.showSayed) return null;
  const s = sprite('cart|' + cart.glasses, () => drawCart(cart.glasses));
  const px = Math.floor((mx - cart.x) / S), py = Math.floor((my - (ground() - CART_H * S)) / S);
  if (px < 0 || py < 0 || px >= s.w || py >= s.h || !s.alpha[py * s.w + px]) return null;
  for (const [k, r] of Object.entries(CART_PARTS)) if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return k as keyof typeof CART_PARTS;
  return 'body';
}
type Hit = { type: 'actor'; a: Actor } | { type: 'cart'; part: string } | null;
function hitTest(mx: number, my: number): Hit {
  const visibleTeam = [...team.values()].filter((a) => !hiddenPeers.includes(a) && settings.showTeam);
  for (const a of [me, ...visibleTeam]) if (hitActor(a, mx, my)) return { type: 'actor', a };
  if (settings.showSayed && hitActor(sayed, mx, my)) return { type: 'actor', a: sayed };
  const c = hitCart(mx, my);
  return c ? { type: 'cart', part: c } : null;
}

let interactive = false;
function setInteractive(on: boolean) {
  if (on === interactive) return;
  interactive = on;
  window.amm.setInteractive(on);
  document.body.style.cursor = on ? 'pointer' : 'default';
}

let hoverId: string | null = null;
let drag: { a: Actor | 'cart'; dx: number; dy: number; moved: boolean; sx: number; sy: number } | null = null;
let menuAwayTimer: number | null = null;

function overUi(e: MouseEvent) {
  const t = e.target as HTMLElement;
  return !!t.closest('#menu, #more');
}

window.addEventListener('mousemove', (e) => {
  if (drag) {
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) startDrag();
    if (drag.moved) {
      if (drag.a === 'cart') {
        cart.x = Math.max(0, Math.min(W - cartW(), e.clientX - drag.dx));
        if (!sayedBusy) sayed.x = sayedHome();
        cart.wheelSpinUntil = Date.now() + 200;
      } else {
        drag.a.x = e.clientX - drag.dx;
        drag.a.y = Math.min(ground(), e.clientY - drag.dy);
      }
      wake();
    }
    return;
  }
  const ui = overUi(e);
  const hit = ui ? null : hitTest(e.clientX, e.clientY);
  const newHover = hit?.type === 'actor' ? hit.a.id : null;
  if (newHover !== hoverId) {
    hoverId = newHover;
    wake();
  }
  setInteractive(ui || !!hit);
  if (menuEl.style.display === 'block') {
    if (ui) {
      if (menuAwayTimer) clearTimeout(menuAwayTimer);
      menuAwayTimer = null;
    } else if (!menuAwayTimer && !typing) menuAwayTimer = window.setTimeout(closeMenu, 2500);
  }
});

window.addEventListener('mousedown', (e) => {
  if (overUi(e) || e.button !== 0) return;
  const hit = hitTest(e.clientX, e.clientY);
  if (!hit) {
    closeMenu();
    return;
  }
  if (hit.type === 'actor') {
    const a = hit.a;
    if (a.peer || (a === sayed && sayedBusy)) {
      drag = null;
      return;
    }
    drag = { a, dx: e.clientX - a.x, dy: e.clientY - a.y, moved: false, sx: e.clientX, sy: e.clientY };
  } else if (hit.part === 'body' || hit.part === 'wheels') {
    drag = { a: 'cart', dx: e.clientX - cart.x, dy: 0, moved: false, sx: e.clientX, sy: e.clientY };
  }
});

function startDrag() {
  if (!drag) return;
  drag.moved = true;
  closeMenu();
  if (drag.a !== 'cart') {
    const a = drag.a;
    a.dragging = true;
    a.target = null;
    a.arrive?.();
    a.arrive = undefined;
    a.asleep = false;
    if (a.kind === 'sayed') a.eyes = 'wide';
  }
}

window.addEventListener('mouseup', (e) => {
  const d = drag;
  drag = null;
  if (d && d.moved) {
    if (d.a !== 'cart') {
      d.a.dragging = false;
      d.a.falling = true;
      d.a.vy = 0;
      if (d.a === sayed) {
        setTimeout(() => !sayedBusy && !sayed.dragging && walkTo(sayed, sayedHome()), 900);
      } else layoutTeam();
    }
    savePositions();
    wake();
    return;
  }
  if (overUi(e) || e.button !== 0) return;
  const hit = hitTest(e.clientX, e.clientY);
  if (!hit) return;
  if (hit.type === 'cart') return poke(hit.part);
  const a = hit.a;
  if (a === sayed) {
    if (sayedBusy) return say(sayed, 'ثواني يا باشا، إيدي مش فاضية', 2000);
    sayed.waveUntil = Date.now() + 1000;
    if (!sayed.bubble) say(sayed, 'أيوه يا باشا، تشرب إيه؟', 3500);
    return openDrinkMenu(a);
  }
  if (a === me) {
    me.waveUntil = Date.now() + 1200;
    return;
  }
  if (a.peer) openPeerMenu(a);
});

window.addEventListener('contextmenu', (e) => {
  if (hitTest(e.clientX, e.clientY)) window.amm.openSettings();
});

function poke(part: string) {
  const cy = ground() - CART_H * S;
  switch (part) {
    case 'kettle':
      puff(cart.x + 9 * S, cy, 14);
      sfx.steam();
      if (Math.random() < 0.3) sfx.whistle();
      break;
    case 'stove':
      cart.flameUntil = Date.now() + 1500;
      sfx.pop();
      break;
    case 'glasses':
      sfx.clink();
      break;
    case 'sugar':
      sfx.pop();
      break;
    case 'mint':
      cart.mintUntil = Date.now() + 1200;
      break;
    case 'wheels':
      cart.wheelSpinUntil = Date.now() + 1200;
      break;
  }
  wake();
}

// ------------------------------------------------------------------ menus
let typing = false;
function setTyping(on: boolean) {
  if (on === typing) return;
  typing = on;
  window.amm.setTyping(on);
}

function closeMenu() {
  setTyping(false);
  menuEl.style.display = 'none';
  menuEl.innerHTML = '';
  if (menuAwayTimer) clearTimeout(menuAwayTimer);
  menuAwayTimer = null;
}

function placeMenu(a: Actor) {
  menuEl.style.display = 'block';
  const r = menuEl.getBoundingClientRect();
  const h = actorSize(a).h * S;
  let left = a.x - r.width / 2;
  left = Math.max(6, Math.min(W - r.width - 6, left));
  let top = a.y - h - r.height - 48;
  if (top < 6) top = 6;
  menuEl.style.left = left + 'px';
  menuEl.style.top = top + 'px';
}

const DRINK_COLORS: Record<Drink, string> = {
  tea: '#A3431A', mint: '#6E8B2A', coffee: '#4A2C1A', coffeeMedium: '#5C3820', coffeePlain: '#2E1C12', anise: '#D8C48A', hibiscus: '#9B1C3A',
};
function cupIcon(d: Drink) {
  const s = sprite('cup|' + d, () => drawCup(DRINK_COLORS[d]));
  const c = document.createElement('canvas');
  c.width = s.w * 2;
  c.height = s.h * 2;
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  x.drawImage(s.cv, 0, 0, c.width, c.height);
  c.className = 'cup';
  return c;
}

function button(label: string, onClick: () => void, icon?: HTMLElement) {
  const b = document.createElement('button');
  if (icon) b.appendChild(icon);
  const span = document.createElement('span');
  span.textContent = label;
  b.appendChild(span);
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return b;
}
function heading(text: string) {
  const h = document.createElement('div');
  h.className = 'head';
  h.textContent = text;
  return h;
}

function openDrinkMenu(a: Actor) {
  closeMenu();
  menuEl.appendChild(heading('تشرب إيه؟'));
  const grid = document.createElement('div');
  grid.className = 'grid';
  for (const d of DRINKS)
    grid.appendChild(
      button(DRINK_LABELS[d], () => {
        closeMenu();
        order(d, me);
      }, cupIcon(d)),
    );
  menuEl.appendChild(grid);
  const foot = document.createElement('div');
  foot.className = 'foot';
  foot.appendChild(button('الإعدادات', () => { closeMenu(); window.amm.openSettings(); }));
  menuEl.appendChild(foot);
  placeMenu(a);
}

function openPeerMenu(a: Actor) {
  closeMenu();
  const p = a.peer!;
  menuEl.appendChild(heading(p.name));
  if (!p.online) {
    const n = document.createElement('div');
    n.className = 'note';
    n.textContent = p.name + ' مش فاتح البرنامج دلوقتي، جرّب بعدين.';
    menuEl.appendChild(n);
    placeMenu(a);
    return;
  }
  const sub1 = document.createElement('div');
  sub1.className = 'sub';
  sub1.textContent = 'ابعتله مشروب';
  menuEl.appendChild(sub1);
  const grid = document.createElement('div');
  grid.className = 'grid';
  for (const d of DRINKS)
    grid.appendChild(
      button(DRINK_LABELS[d], () => {
        closeMenu();
        window.amm.sendDrink(p.id, d);
        sayLine(sayed, 'sentToTeammate', { name: p.name, drink: DRINK_LABELS[d] }, 3500);
        sfx.clink();
        // use the real character (the overflow list passes a copy) and make sure it's on screen
        const target = team.get(p.id);
        if (target) {
          target.lastActive = Date.now();
          layoutTeam(true);
          order(d, target);
        }
      }, cupIcon(d)),
    );
  menuEl.appendChild(grid);
  const sub2 = document.createElement('div');
  sub2.className = 'sub';
  sub2.textContent = 'ابعتله رسالة';
  menuEl.appendChild(sub2);
  const form = document.createElement('form');
  form.className = 'compose';
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = 80;
  input.placeholder = 'اكتب رسالتك';
  input.dir = 'auto';
  const go = document.createElement('button');
  go.type = 'submit';
  go.textContent = 'ابعت';
  form.append(input, go);
  // the window can't take the keyboard until asked, so ask on the first click into the box
  input.addEventListener('mousedown', () => {
    setTyping(true);
    setTimeout(() => input.focus(), 60);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!text) return;
    closeMenu();
    window.amm.sendText(p.id, text);
    me.talkUntil = Date.now() + 900;
    say(me, text, 4000 + text.length * 60);
  });
  menuEl.appendChild(form);
  const list = document.createElement('div');
  list.className = 'list';
  PRESET_MESSAGES.forEach((m, i) =>
    list.appendChild(
      button(m, () => {
        closeMenu();
        window.amm.sendMessage(p.id, i);
        me.talkUntil = Date.now() + 900;
        say(me, m, 3000);
      }),
    ),
  );
  menuEl.appendChild(list);
  placeMenu(a);
}

moreEl.addEventListener('click', () => {
  closeMenu();
  menuEl.appendChild(heading('باقي التيم'));
  const list = document.createElement('div');
  list.className = 'list';
  for (const a of hiddenPeers) list.appendChild(button(a.name + (a.peer!.online ? '' : ' (مش فاتح)'), () => openPeerMenu({ ...a, x: parseFloat(moreEl.style.left), y: ground() })));
  menuEl.appendChild(list);
  placeMenu({ ...me, x: parseFloat(moreEl.style.left) });
});

// ------------------------------------------------------------------ autonomous life
let nextOffer = Date.now() + 25_000;
function scheduleOffer() {
  const base = settings.offerEveryMinutes * 60_000;
  nextOffer = Date.now() + base * (0.7 + Math.random() * 0.6);
}

setInterval(() => {
  const now = Date.now();
  if (settings.paused || !settings.showSayed) return;
  if (userIdle) return;
  if (!sayedBusy && now > nextOffer && !sayed.dragging) {
    sayed.waveUntil = now + 2000;
    sayLine(sayed, 'offer', {}, 9000);
    sfx.offerChime();
    scheduleOffer();
    return;
  }
  if (!sayedBusy && talk.canSay('idle', 25 * 60_000) && talk.canSay('offer', 5 * 60_000) && Math.random() < 0.01) {
    sayLine(sayed, 'idle', {}, 5000);
  }
  // you wander a little now and then
  if (!me.glass && !me.dragging && !me.falling && me.target === null && Math.random() < 0.004) {
    const home = settings.positions.meX === null ? sayedHome() + 38 * S : settings.positions.meX * W;
    const x = home + (Math.random() - 0.5) * 16 * S;
    walkTo(me, x).then(() => (me.facing = 1));
  }
}, 1000);

function setIdle(idle: boolean) {
  userIdle = idle;
  sayed.asleep = idle && !sayedBusy;
  me.asleep = idle;
  if (!idle) {
    sayed.waveUntil = Date.now() + 1500;
    if (settings.dialogue) sayLine(sayed, 'greet', {}, 4000);
  }
  wake();
}

// ------------------------------------------------------------------ events from the app
function syncTeam(peers: Peer[]) {
  const ids = new Set(peers.map((p) => p.id));
  for (const id of [...team.keys()]) if (!ids.has(id)) team.delete(id);
  for (const p of peers) {
    let a = team.get(p.id);
    if (!a) {
      a = makeActor(p.id, 'person', p.name, p.avatar);
      a.facing = -1;
      team.set(p.id, a);
    }
    a.peer = p;
    a.name = p.name;
    a.avatar = p.avatar;
    a.asleep = !p.online;
    a.dim = p.online ? 1 : 0.55;
  }
  layoutTeam();
  wake();
}

window.amm.onEvent((ev) => {
  switch (ev.kind) {
    case 'settings': {
      const scaleChanged = ev.settings.scale !== settings.scale;
      const first = !me.name;
      settings = ev.settings;
      me.avatar = settings.avatar;
      me.name = settings.name;
      setSoundEnabled(settings.sound);
      if (scaleChanged || first) layoutHome();
      if (first) {
        const greeting = dayPart(new Date().getHours()) === 'morning' ? 'greetMorning' : 'greet';
        setTimeout(() => {
          sayed.waveUntil = Date.now() + 1500;
          sayLine(sayed, greeting, {}, 4000);
        }, 1200);
        scheduleOffer();
      }
      layoutTeam();
      wake();
      break;
    }
    case 'peers':
      syncTeam(ev.peers);
      break;
    case 'drinkReceived': {
      sfx.drinkChime();
      const a = team.get(ev.fromId);
      if (a) {
        a.lastActive = Date.now();
        layoutTeam();
      }
      order(ev.drink, me, { id: ev.fromId, name: ev.fromName });
      break;
    }
    case 'drankAck': {
      const a = team.get(ev.fromId);
      if (a && !hiddenPeers.includes(a)) {
        a.waveUntil = Date.now() + 1500;
      }
      sayLine(sayed, 'teammateDrank', { name: ev.fromName }, 3500);
      break;
    }
    case 'messageReceived': {
      const text = PRESET_MESSAGES[ev.messageIndex];
      const a = team.get(ev.fromId);
      sfx.messageChime();
      if (!a) break;
      // a teammate who just reached out moves to the front of the line so they're on screen
      a.lastActive = Date.now();
      layoutTeam();
      a.waveUntil = Date.now() + 1500;
      say(a, text, 8000);
      break;
    }
    case 'textReceived': {
      const a = team.get(ev.fromId);
      sfx.messageChime();
      if (!a) break;
      a.lastActive = Date.now();
      layoutTeam();
      a.waveUntil = Date.now() + 1500;
      say(a, ev.text, 8000 + ev.text.length * 60);
      break;
    }
    case 'paused':
      settings.paused = ev.paused;
      break;
    case 'resetPositions':
      settings.positions = { cartX: null, meX: null };
      layoutHome();
      break;
    case 'userIdle':
      setIdle(ev.idle);
      break;
    case 'update':
      // said once; the tray menu keeps the button
      sayed.waveUntil = Date.now() + 2000;
      say(sayed, ev.ready ? 'في نسخة جديدة يا باشا، هتشتغل المرة الجاية' : 'في نسخة جديدة يا باشا، نزّلها من أيقونة الشاي', 9000);
      sfx.offerChime();
      break;
  }
});

// End-to-end tests read the scene through this; it only exists when the app runs under test.
if (new URLSearchParams(location.search).get('e2e') === '1') {
  const box = (a: Actor) => {
    const s = spriteOf(a);
    const left = a.kind === 'sayed' ? sayedLeft() : a.x - (s.w * S) / 2;
    return { x: a.x, y: a.y, left, top: a.y - s.h * S, w: s.w * S, h: s.h * S, cx: left + (s.w * S) / 2, cy: a.y - (s.h * S) / 2 };
  };
  const who = (a: Actor) => ({ id: a.id, name: a.name, glass: a.glass, arm: a.arm, asleep: a.asleep, bubble: a.bubble?.text ?? null, hidden: hiddenPeers.includes(a), box: box(a) });
  (window as any).__qa3daDebug = () => ({
    sayedBusy,
    queue: queue.length,
    sayed: who(sayed),
    me: who(me),
    team: [...team.values()].map(who),
    menuOpen: menuEl.style.display === 'block',
    interactive,
    typing,
    cart: { x: cart.x, glasses: cart.glasses, w: cartW(), h: CART_H * S, ground: ground() },
    scale: S,
  });
}

window.addEventListener('resize', resize);
resize();
window.amm.ready();
