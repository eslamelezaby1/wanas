import { app, shell } from 'electron';
import { autoUpdater } from 'electron-updater';

export type UpdateState = { kind: 'none' } | { kind: 'ready'; version: string } | { kind: 'available'; version: string };

const RELEASES_PAGE = 'https://github.com/eslamelezaby1/wanas/releases/latest';
const EVERY_MS = 4 * 60 * 60 * 1000;

/**
 * Checks GitHub Releases for a newer version.
 * Windows and Linux: downloads it quietly and installs it the next time the app quits.
 * Mac: macOS only lets signed apps replace themselves, so until the app is signed with an
 * Apple Developer ID we only tell the user and open the download page.
 * Nothing is sent except the request for the latest version's details.
 */
export class Updater {
  state: UpdateState = { kind: 'none' };
  private canSelfInstall = process.platform !== 'darwin' || process.env.WANAS_MAC_SIGNED === '1';

  constructor(private onChange: (s: UpdateState) => void) {}

  start() {
    if (!app.isPackaged) return; // nothing to update while developing
    autoUpdater.autoDownload = this.canSelfInstall;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.logger = null;
    autoUpdater.on('update-available', (info) => {
      if (!this.canSelfInstall) this.set({ kind: 'available', version: info.version });
    });
    autoUpdater.on('update-downloaded', (info) => this.set({ kind: 'ready', version: info.version }));
    autoUpdater.on('error', (e) => console.warn('[update] check failed', e?.message ?? e));
    const check = () => autoUpdater.checkForUpdates().catch(() => {});
    setTimeout(check, 15_000);
    setInterval(check, EVERY_MS);
  }

  /** Restart into the new version now, or open the download page on a Mac. */
  apply() {
    if (this.state.kind === 'ready') autoUpdater.quitAndInstall();
    else if (this.state.kind === 'available') shell.openExternal(RELEASES_PAGE);
  }

  private set(s: UpdateState) {
    this.state = s;
    this.onChange(s);
  }
}
