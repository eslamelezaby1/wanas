import { app } from 'electron';
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { loadSettings } from '../shared/settings';
import { cleanName, isValidAvatar } from '../shared/protocol';
import type { Peer, Settings } from '../shared/types';

interface Saved {
  id: string;
  settings: Settings;
  peers: Peer[];
}

/** Small JSON file in the app's own data folder. No database, nothing leaves the machine. */
export class Store {
  private file: string;
  data: Saved;
  private timer: NodeJS.Timeout | null = null;

  constructor() {
    const dir = app.getPath('userData');
    mkdirSync(dir, { recursive: true });
    this.file = join(dir, 'amm-sayed.json');
    let raw: any = {};
    try {
      raw = JSON.parse(readFileSync(this.file, 'utf8'));
    } catch {
      /* first run */
    }
    const id = typeof raw.id === 'string' && /^[0-9a-f]{32}$/.test(raw.id) ? raw.id : randomBytes(16).toString('hex');
    const peers: Peer[] = Array.isArray(raw.peers)
      ? raw.peers
          .filter((p: any) => p && /^[0-9a-f]{32}$/.test(p.id) && cleanName(p.name) && isValidAvatar(p.avatar))
          .map((p: any) => ({ id: p.id, name: cleanName(p.name)!, avatar: p.avatar, online: false, lastSeen: Number(p.lastSeen) || 0 }))
      : [];
    this.data = { id, settings: loadSettings(raw.settings), peers };
    this.saveNow();
  }

  save() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.saveNow(), 400);
  }

  saveNow() {
    const tmp = this.file + '.tmp';
    const peers = this.data.peers.map((p) => ({ ...p, online: false }));
    writeFileSync(tmp, JSON.stringify({ ...this.data, peers }, null, 2));
    renameSync(tmp, this.file);
  }
}
