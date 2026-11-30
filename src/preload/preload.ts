import { contextBridge, ipcRenderer } from 'electron';
import type { OverlayEvent, Settings } from '../shared/types';

// Only these narrow calls are exposed to the pages. No Node, no raw ipcRenderer.
contextBridge.exposeInMainWorld('amm', {
  ready: () => ipcRenderer.send('overlay:ready'),
  setInteractive: (on: boolean) => ipcRenderer.send('overlay:interactive', !!on),
  savePositions: (pos: { cartX: number; meX: number }) => ipcRenderer.send('overlay:positions', pos),
  openSettings: () => ipcRenderer.send('overlay:openSettings'),
  sendDrink: (peerId: string, drink: string) => ipcRenderer.send('team:drink', peerId, drink),
  sendDrank: (peerId: string, drink: string) => ipcRenderer.send('team:drank', peerId, drink),
  sendMessage: (peerId: string, index: number) => ipcRenderer.send('team:message', peerId, index),
  sendText: (peerId: string, text: string) => ipcRenderer.send('team:text', peerId, String(text)),
  setTyping: (on: boolean) => ipcRenderer.send('overlay:typing', !!on),
  onEvent: (cb: (ev: OverlayEvent) => void) => {
    ipcRenderer.on('overlay:event', (_e, ev) => cb(ev));
  },
  getSettings: (): Promise<Settings | null> => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch: Partial<Settings>): Promise<Settings | null> => ipcRenderer.invoke('settings:update', patch),
  onSettingsChanged: (cb: (s: Settings) => void) => {
    ipcRenderer.on('settings:changed', (_e, s) => cb(s));
  },
});
