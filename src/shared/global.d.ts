import type { Drink, OverlayEvent, Settings } from './types';

/** The only API the pages get, defined in src/preload/preload.ts. */
export interface AmmApi {
  ready(): void;
  setInteractive(on: boolean): void;
  savePositions(p: { cartX: number; meX: number }): void;
  openSettings(): void;
  sendDrink(peerId: string, drink: Drink): void;
  sendDrank(peerId: string, drink: Drink): void;
  sendMessage(peerId: string, index: number): void;
  sendText(peerId: string, text: string): void;
  setTyping(on: boolean): void;
  onEvent(cb: (ev: OverlayEvent) => void): void;
  getSettings(): Promise<Settings | null>;
  updateSettings(p: Partial<Settings>): Promise<Settings | null>;
  onSettingsChanged(cb: (s: Settings) => void): void;
}

declare global {
  interface Window {
    amm: AmmApi;
  }
}
