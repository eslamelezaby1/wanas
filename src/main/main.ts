import { app, BrowserWindow, ipcMain, Menu, nativeImage, powerMonitor, screen, Tray, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron';
import { join } from 'node:path';
import { Store } from './store';
import { Lan } from './lan';
import { DemoTeammate } from './demo';
import { Updater } from './updater';
import { mergeSettings } from '../shared/settings';
import { cleanMessage, effectiveTeamCode } from '../shared/protocol';
import { DRINKS, PRESET_MESSAGES, type Drink, type OverlayEvent, type Peer } from '../shared/types';

// A second copy can run with its own profile for testing the team features on one machine:
// AMM_PROFILE=2 npm start
// The app was renamed from "Amm Sayed" to "Qa3da": keep reading the same data folder so nobody loses their settings.
app.setPath('userData', join(app.getPath('appData'), 'Amm Sayed'));
const profile = (process.env.AMM_PROFILE || '').replace(/\W/g, '');
if (profile) app.setPath('userData', app.getPath('userData') + '-' + profile);
else if (!app.requestSingleInstanceLock()) app.quit();

// Test-only switches. Neither is ever set in a real install.
//   QA3DA_E2E=1    exposes app state to the end-to-end tests
//   QA3DA_SMOKE=1  starts, checks the windows and tray came up, writes a report and quits
const E2E = process.env.QA3DA_E2E === '1';
const SMOKE = process.env.QA3DA_SMOKE === '1';

let store: Store;
let lan: Lan;
let overlay: BrowserWindow | null = null;
let settingsWin: BrowserWindow | null = null;
let tray: Tray | null = null;
let hidden = false;
let demo: DemoTeammate;
let updater: Updater;

const ASSETS = join(__dirname, 'assets');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

function push(ev: OverlayEvent) {
  overlay?.webContents.send('overlay:event', ev);
}

function peersForOverlay(): Peer[] {
  return store.data.settings.demoTeammate ? [...store.data.peers, demo.peer] : store.data.peers;
}

function createOverlay() {
  const { workArea } = screen.getPrimaryDisplay();
  overlay = new BrowserWindow({
    ...workArea,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    skipTaskbar: true,
    focusable: false,
    alwaysOnTop: store.data.settings.alwaysOnTop,
    show: false,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  applyLayer();
  if (process.platform === 'darwin') overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  // Clicks pass straight through to the apps underneath until the pointer is over a character.
  overlay.setIgnoreMouseEvents(true, { forward: true });
  overlay.loadFile(join(__dirname, 'overlay.html'), E2E ? { query: { e2e: '1' } } : undefined);
  overlay.once('ready-to-show', () => overlay?.showInactive());
  lockDown(overlay);
  overlay.on('closed', () => (overlay = null));
}

/**
 * By default the overlay is an ordinary window that never takes focus. Clicks on empty areas pass
 * through and bring the app underneath to the front, so app windows cover the characters and
 * they show only where the desktop is visible.
 */
function applyLayer() {
  if (!overlay) return;
  if (store.data.settings.alwaysOnTop) overlay.setAlwaysOnTop(true, 'floating');
  else overlay.setAlwaysOnTop(false);
}

function fitOverlay() {
  if (!overlay) return;
  overlay.setBounds(screen.getPrimaryDisplay().workArea);
}

function openSettings() {
  if (settingsWin) {
    settingsWin.show();
    settingsWin.focus();
    return;
  }
  settingsWin = new BrowserWindow({
    width: 440,
    height: 720,
    resizable: false,
    title: 'إعدادات ونس',
    backgroundColor: '#F6F1E7',
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  settingsWin.setMenuBarVisibility(false);
  settingsWin.loadFile(join(__dirname, 'settings.html'));
  lockDown(settingsWin);
  settingsWin.on('closed', () => (settingsWin = null));
  if (process.platform === 'darwin') app.dock?.show().catch(() => {});
  settingsWin.on('closed', () => process.platform === 'darwin' && app.dock?.hide());
}

function lockDown(win: BrowserWindow) {
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

function setHidden(h: boolean) {
  hidden = h;
  if (!overlay) return;
  if (h) overlay.hide();
  else overlay.showInactive();
  buildTray();
}

function buildTray() {
  if (!tray) {
    const icon = nativeImage.createFromPath(join(ASSETS, process.platform === 'darwin' ? 'trayTemplate.png' : 'tray.png'));
    if (process.platform === 'darwin') icon.setTemplateImage(true);
    tray = new Tray(icon);
    tray.setToolTip('ونس');
  }
  const s = store.data.settings;
  const items: Electron.MenuItemConstructorOptions[] = [
      { label: hidden ? 'إظهار عم عبده' : 'إخفاء عم عبده', click: () => setHidden(!hidden) },
      {
        label: 'إيقاف الحركة مؤقتًا',
        type: 'checkbox',
        checked: s.paused,
        click: (item) => applySettings({ paused: item.checked }),
      },
      {
        label: 'زميل تجريبي',
        type: 'checkbox',
        checked: s.demoTeammate,
        click: (item) => applySettings({ demoTeammate: item.checked }),
      },
      { type: 'separator' },
      ...(updater?.state.kind === 'ready'
        ? [{ label: `حدّث لنسخة ${updater.state.version} دلوقتي`, click: () => updater.apply() }]
        : updater?.state.kind === 'available'
          ? [{ label: `نزّل نسخة ${updater.state.version} الجديدة`, click: () => updater.apply() }]
          : []),
      { label: 'الإعدادات وشكل الشخصية…', click: openSettings },
      { label: 'رجّع الشخصيات لأماكنها', click: () => applySettings({ positions: { cartX: null, meX: null } }, true) },
      { type: 'separator' },
      { label: 'خروج', role: 'quit' },
  ];
  (tray as any)._qa3daItems = items.map((i) => i.label).filter(Boolean);
  tray.setContextMenu(Menu.buildFromTemplate(items));
}

async function applySettings(patch: unknown, resetPositions = false) {
  const before = store.data.settings;
  const after = mergeSettings(before, patch);
  store.data.settings = after;
  store.save();
  if (after.alwaysOnTop !== before.alwaysOnTop) applyLayer();
  if (after.demoName !== before.demoName) demo.setName(after.demoName);
  if (after.demoTeammate !== before.demoTeammate) {
    if (after.demoTeammate) demo.start();
    else demo.stop();
  }
  if (after.demoTeammate !== before.demoTeammate || after.demoName !== before.demoName) push({ kind: 'peers', peers: peersForOverlay() });
  if (after.launchAtLogin !== before.launchAtLogin && app.isPackaged) app.setLoginItemSettings({ openAtLogin: after.launchAtLogin });
  if (after.teamCode !== before.teamCode) {
    for (const p of store.data.peers) p.online = false;
    store.data.peers = []; // a new team means a new set of teammates
    await lan.start(effectiveTeamCode(after.teamCode));
    push({ kind: 'peers', peers: peersForOverlay() });
  } else if (after.name !== before.name || JSON.stringify(after.avatar) !== JSON.stringify(before.avatar)) {
    lan.broadcastHello();
  }
  push({ kind: 'settings', settings: after });
  if (resetPositions) push({ kind: 'resetPositions' });
  settingsWin?.webContents.send('settings:changed', after);
  buildTray();
  return after;
}

function fromOverlay(e: IpcMainEvent | IpcMainInvokeEvent) {
  return !!overlay && e.sender === overlay.webContents;
}
function fromSettings(e: IpcMainEvent | IpcMainInvokeEvent) {
  return !!settingsWin && e.sender === settingsWin.webContents;
}
const isDrink = (d: unknown): d is Drink => DRINKS.includes(d as Drink);
const isPeer = (id: unknown): id is string => typeof id === 'string' && peersForOverlay().some((p) => p.id === id);

function wireIpc() {
  ipcMain.on('overlay:interactive', (e, on) => {
    if (!fromOverlay(e) || typeof on !== 'boolean') return;
    overlay!.setIgnoreMouseEvents(!on, { forward: true });
  });
  // The overlay normally never takes the keyboard. It does only while the user types a message.
  ipcMain.on('overlay:typing', (e, on) => {
    if (!fromOverlay(e) || typeof on !== 'boolean') return;
    overlay!.setFocusable(on);
    if (on) overlay!.focus();
    else overlay!.blur();
  });
  ipcMain.on('overlay:ready', (e) => {
    if (!fromOverlay(e)) return;
    push({ kind: 'settings', settings: store.data.settings });
    push({ kind: 'peers', peers: peersForOverlay() });
  });
  ipcMain.on('overlay:positions', (e, pos) => {
    if (!fromOverlay(e)) return;
    store.data.settings = mergeSettings(store.data.settings, { positions: pos });
    store.save();
  });
  ipcMain.on('overlay:openSettings', (e) => fromOverlay(e) && openSettings());
  ipcMain.on('team:drink', (e, peerId, drink) => {
    if (!fromOverlay(e) || !isPeer(peerId) || !isDrink(drink)) return;
    if (peerId === demo.peer.id) demo.receiveDrink(drink);
    else lan.send(peerId, { type: 'drink', drink });
  });
  ipcMain.on('team:drank', (e, peerId, drink) => {
    if (fromOverlay(e) && isPeer(peerId) && isDrink(drink) && peerId !== demo.peer.id) lan.send(peerId, { type: 'drank', drink });
  });
  ipcMain.on('team:message', (e, peerId, index) => {
    if (fromOverlay(e) && isPeer(peerId) && Number.isInteger(index) && index >= 0 && index < PRESET_MESSAGES.length)
      peerId === demo.peer.id ? demo.receiveMessage() : lan.send(peerId, { type: 'msg', index });
  });
  ipcMain.on('team:text', (e, peerId, raw) => {
    const text = cleanMessage(raw);
    if (!fromOverlay(e) || !isPeer(peerId) || !text) return;
    if (peerId === demo.peer.id) demo.receiveMessage();
    else lan.send(peerId, { type: 'text', text });
  });
  ipcMain.handle('settings:get', (e) => (fromSettings(e) ? store.data.settings : null));
  ipcMain.handle('settings:update', (e, patch) => (fromSettings(e) ? applySettings(patch) : null));
}

function wireLan() {
  const nameOf = (id: string) => store.data.peers.find((p) => p.id === id)?.name ?? 'حد من التيم';
  lan.on('hello', (id: string, name: string, avatar) => {
    const existing = store.data.peers.find((p) => p.id === id);
    if (existing) Object.assign(existing, { name, avatar, online: true, lastSeen: Date.now() });
    else store.data.peers.push({ id, name, avatar, online: true, lastSeen: Date.now() });
    store.data.peers = store.data.peers.slice(-30);
    store.save();
    push({ kind: 'peers', peers: peersForOverlay() });
  });
  lan.on('offline', (id: string) => {
    const p = store.data.peers.find((x) => x.id === id);
    if (p) p.online = false;
    push({ kind: 'peers', peers: peersForOverlay() });
  });
  lan.on('drink', (id: string, drink: Drink) => push({ kind: 'drinkReceived', fromId: id, fromName: nameOf(id), drink }));
  lan.on('drank', (id: string, drink: Drink) => push({ kind: 'drankAck', fromId: id, fromName: nameOf(id), drink }));
  lan.on('text', (id: string, text: string) => push({ kind: 'textReceived', fromId: id, fromName: nameOf(id), text }));
  lan.on('msg', (id: string, index: number) => push({ kind: 'messageReceived', fromId: id, fromName: nameOf(id), messageIndex: index }));
}

app.whenReady().then(async () => {
  if (process.platform === 'darwin') app.dock?.hide();
  store = new Store();
  for (const p of store.data.peers) p.online = false;
  lan = new Lan(store.data.id, () => ({
    name: store.data.settings.name || 'زميل',
    avatar: store.data.settings.avatar,
  }));
  updater = new Updater((s) => {
    buildTray();
    if (s.kind !== 'none') push({ kind: 'update', version: s.version, ready: s.kind === 'ready' });
  });
  demo = new DemoTeammate(push);
  demo.setName(store.data.settings.demoName);
  if (store.data.settings.demoTeammate) demo.start();
  wireIpc();
  wireLan();
  createOverlay();
  buildTray();
  screen.on('display-metrics-changed', fitOverlay);
  screen.on('display-added', fitOverlay);
  screen.on('display-removed', fitOverlay);
  if (E2E) {
    (globalThis as any).__qa3da = {
      push,
      applySettings,
      data: () => store.data,
      windows: () => ({ overlay, settingsWin }),
      lanRunning: () => lan.running,
      demoId: () => demo.peer.id,
      trayItems: () => (tray as any)?._qa3daItems ?? [],
    };
  }
  if (SMOKE) {
    const started = Date.now();
    overlay!.once('ready-to-show', async () => {
      await new Promise((r) => setTimeout(r, 2500));
      // the page must not be able to reach Node: no require, no process, only the small bridge
      const secure = await overlay!.webContents
        .executeJavaScript("typeof require === 'undefined' && typeof process === 'undefined' && typeof window.amm === 'object'")
        .catch(() => false);
      const report = {
        ok: !!overlay && overlay.isVisible() && !!tray && secure === true,
        overlayVisible: !!overlay?.isVisible(),
        tray: !!tray,
        secure,
        version: app.getVersion(),
        name: app.getName(),
        platform: process.platform,
        startupMs: Date.now() - started,
      };
      const { writeFileSync } = await import('node:fs');
      if (process.env.QA3DA_SMOKE_REPORT) writeFileSync(process.env.QA3DA_SMOKE_REPORT, JSON.stringify(report, null, 2));
      console.log('[smoke]', JSON.stringify(report));
      app.exit(report.ok ? 0 : 1);
    });
  }
  if (process.env.AMM_SNAPSHOT) {
    store.data.settings = mergeSettings(store.data.settings, { name: 'عمر', teamCode: 'DEMO', avatar: { ...store.data.settings.avatar, glasses: true } });
    runSnapshot(process.env.AMM_SNAPSHOT);
    return;
  }
  await lan.start(effectiveTeamCode(store.data.settings.teamCode)).catch((e) => console.warn('[lan] could not start', e));
  if (!store.data.settings.name) openSettings();
  updater.start();
  // Only the idle time in seconds is read, nothing about what the user is doing.
  let wasIdle = false;
  setInterval(() => {
    const idle = powerMonitor.getSystemIdleTime() > 5 * 60;
    if (idle !== wasIdle) push({ kind: 'userIdle', idle });
    wasIdle = idle;
  }, 30_000);
});

// Dev-only: renders a scripted scene to PNG files so the art can be checked without a person watching.
async function runSnapshot(dir: string) {
  const { writeFileSync, mkdirSync } = await import('node:fs');
  mkdirSync(dir, { recursive: true });
  const shot = async (win: BrowserWindow | null, name: string) => {
    if (!win) return;
    const img = await win.webContents.capturePage();
    writeFileSync(join(dir, name + '.png'), img.toPNG());
  };
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  await sleep(2500);
  const fake = (id: string, name: string, online: boolean, avatar: any): Peer => ({ id, name, online, lastSeen: Date.now(), avatar });
  store.data.peers = [
    fake('1'.repeat(32), 'أحمد', true, { hairStyle: 'short', hair: '#141414', skin: '#B9794A', shirt: '#D85A30', pants: '#3E3B39', shoes: '#2C2C2A', glasses: false, beard: true }),
    fake('2'.repeat(32), 'منى', false, { hairStyle: 'long', hair: '#5A2E1A', skin: '#E8B48A', shirt: '#7F77DD', pants: '#3C3489', shoes: '#F1EFE8', glasses: false, beard: false }),
    fake('3'.repeat(32), 'كريم', true, { hairStyle: 'curly', hair: '#3B2416', skin: '#C98A52', shirt: '#378ADD', pants: '#1E2A3A', shoes: '#F1EFE8', glasses: true, beard: false }),
  ];
  push({ kind: 'peers', peers: store.data.peers });
  await sleep(1500);
  await shot(overlay, '1-idle');
  push({ kind: 'drinkReceived', fromId: '1'.repeat(32), fromName: 'أحمد', drink: 'tea' });
  for (const [t, n] of [[1200, '2-stir'], [1300, '3-pour'], [1500, '4-carry'], [1800, '5-served'], [2500, '6-drinking']] as const) {
    await sleep(t);
    await shot(overlay, n);
  }
  push({ kind: 'messageReceived', fromId: '3'.repeat(32), fromName: 'كريم', messageIndex: 0 });
  await sleep(600);
  await shot(overlay, '7-message');
  // send a drink to the first teammate the way a person would: click them, then pick tea
  await sleep(6000);
  const wc = overlay!.webContents;
  const [w, h] = overlay!.getContentSize();
  const sx = Math.round(w * 0.03) + 56 * 3 + 30 + 38 * 3 + 34 * 3;
  for (const type of ['mouseMove', 'mouseDown', 'mouseUp'] as const)
    wc.sendInputEvent({ type, x: sx, y: h - 4 - 60, button: 'left', clickCount: 1 } as any);
  await sleep(400);
  await wc.executeJavaScript("document.querySelector('#menu .grid button')?.click()");
  for (const [t, n] of [[2600, '9-send-pour'], [1800, '10-send-carry'], [1700, '11-send-drinking'], [1300, '12-send-sip']] as const) {
    await sleep(t);
    await shot(overlay, n);
  }
  push({ kind: 'textReceived', fromId: '1'.repeat(32), fromName: 'أحمد', text: 'الاجتماع اتأجل ساعة، تعالى نشرب شاي الأول وبعدين نكمل الشغل' });
  await sleep(4000);
  await shot(overlay, '13-typed-message');
  for (const type of ['mouseMove', 'mouseDown', 'mouseUp'] as const)
    wc.sendInputEvent({ type, x: sx + 34 * 3, y: h - 4 - 60, button: 'left', clickCount: 1 } as any);
  await sleep(500);
  await shot(overlay, '14-menu');
  openSettings();
  await sleep(1500);
  await shot(settingsWin, '8-settings');
  await settingsWin?.webContents.executeJavaScript('window.scrollTo(0, document.body.scrollHeight)');
  await sleep(300);
  await shot(settingsWin, '8b-settings-bottom');
  app.exit(0);
}

app.on('second-instance', openSettings);
app.on('window-all-closed', () => {
  /* keep running in the tray */
});
app.on('before-quit', () => {
  store?.saveNow();
  lan?.stop();
});
