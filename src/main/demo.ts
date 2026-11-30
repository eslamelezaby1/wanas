import { DRINKS, PRESET_MESSAGES, type Drink, type OverlayEvent, type Peer } from '../shared/types';

/**
 * A pretend teammate that never touches the network. It answers drinks and messages the way
 * a real person's app would, and now and then sends you something, so the team features can
 * be tried on one machine.
 */
export const DEMO_DEFAULT_NAME = 'زميل تجريبي';

export class DemoTeammate {
  readonly peer: Peer = {
    id: 'd0'.repeat(16),
    name: DEMO_DEFAULT_NAME,
    online: true,
    lastSeen: Date.now(),
    avatar: { hairStyle: 'curly', hair: '#3B2416', skin: '#C98A52', shirt: '#E2B13C', pants: '#3E3B39', shoes: '#F1EFE8', glasses: false, beard: true },
  };
  private timers: NodeJS.Timeout[] = [];
  private loop: NodeJS.Timeout | null = null;

  constructor(private push: (ev: OverlayEvent) => void) {}

  setName(name: string) {
    this.peer.name = name || DEMO_DEFAULT_NAME;
  }

  start() {
    this.stop();
    // first surprise comes quickly so there's something to see, then every 3 to 6 minutes
    const next = (ms: number) => {
      this.loop = setTimeout(() => {
        this.surprise();
        next(180_000 + Math.random() * 180_000);
      }, ms);
    };
    next(45_000);
  }

  stop() {
    if (this.loop) clearTimeout(this.loop);
    this.loop = null;
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  /** You sent them a drink: Uncle Abdo carries it over and they drink it on your screen, so wait for that to finish, then say thanks. */
  receiveDrink(drink: Drink) {
    this.later(20_000, () => this.push({ kind: 'drankAck', fromId: this.peer.id, fromName: this.peer.name, drink }));
  }

  /** You sent them a message (ready-made or typed): they answer with one of the ready-made messages. */
  receiveMessage() {
    this.later(2500 + Math.random() * 2000, () => this.sendMessage());
  }

  private surprise() {
    if (Math.random() < 0.5) {
      const drink = DRINKS[Math.floor(Math.random() * DRINKS.length)];
      this.push({ kind: 'drinkReceived', fromId: this.peer.id, fromName: this.peer.name, drink });
    } else this.sendMessage();
  }

  private sendMessage() {
    const messageIndex = Math.floor(Math.random() * PRESET_MESSAGES.length);
    this.push({ kind: 'messageReceived', fromId: this.peer.id, fromName: this.peer.name, messageIndex });
  }

  private later(ms: number, fn: () => void) {
    const t = setTimeout(() => {
      this.timers = this.timers.filter((x) => x !== t);
      fn();
    }, ms);
    this.timers.push(t);
  }
}
