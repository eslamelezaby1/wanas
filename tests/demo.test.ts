import { describe, it, expect, vi, afterEach } from 'vitest';
import { DemoTeammate } from '../src/main/demo';
import type { OverlayEvent } from '../src/shared/types';

afterEach(() => vi.useRealTimers());

describe('virtual coworker', () => {
  it('uses the name the user gives it, and falls back when empty', () => {
    const d = new DemoTeammate(() => {});
    d.setName('مصطفى');
    expect(d.peer.name).toBe('مصطفى');
    d.setName('');
    expect(d.peer.name).toBe('زميل تجريبي');
  });
  it('thanks you after drinking what you sent', () => {
    vi.useFakeTimers();
    const got: OverlayEvent[] = [];
    const d = new DemoTeammate((e) => got.push(e));
    d.receiveDrink('mint');
    vi.advanceTimersByTime(19_000);
    expect(got).toHaveLength(0);
    vi.advanceTimersByTime(2_000);
    expect(got[0]).toMatchObject({ kind: 'drankAck', fromId: d.peer.id, drink: 'mint' });
  });
  it('replies to a message with a ready-made one', () => {
    vi.useFakeTimers();
    const got: OverlayEvent[] = [];
    const d = new DemoTeammate((e) => got.push(e));
    d.receiveMessage();
    vi.advanceTimersByTime(5_000);
    expect(got[0]).toMatchObject({ kind: 'messageReceived', fromId: d.peer.id });
  });
  it('sends something on its own once started, and goes quiet when stopped', () => {
    vi.useFakeTimers();
    const got: OverlayEvent[] = [];
    const d = new DemoTeammate((e) => got.push(e));
    d.start();
    vi.advanceTimersByTime(46_000);
    expect(got.length).toBe(1);
    expect(['drinkReceived', 'messageReceived']).toContain(got[0].kind);
    d.stop();
    vi.advanceTimersByTime(30 * 60_000);
    expect(got.length).toBe(1);
  });
});
