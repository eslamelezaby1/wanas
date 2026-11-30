/** Uncle Abdo's lines, in Egyptian Arabic, grouped by situation. */
export const LINES = {
  offer: ['تشرب شاي يا باشا؟', 'شاي يا هندسة؟', 'أعملك كوباية شاي؟', 'نورت القهوة يا كبير، تشرب إيه؟'],
  greetMorning: ['صباح الفل يا هندسة', 'صباح الخير يا باشا، الشاي على النار'],
  greet: ['نورت القهوة يا كبير', 'عامل إيه يا باشا؟', 'إيه الأخبار يا نجم؟'],
  ordering: ['من عنيا يا باشا', 'أحلى شاي لأحلى زبون', 'ثواني ويكون عندك', 'سكر زيادة ولا عامل دايت؟'],
  serving: ['اتفضل يا باشا، بالهنا والشفا', 'اشرب وروق', 'خدلك كوباية شاي وروق'],
  tooMuch: ['إنت بتشرب شاي ولا بتستحمى بيه؟', 'حاسب على قلبك يا هندسة', 'هو إحنا هنخلص السكر النهارده؟'],
  idle: ['الدنيا مش مستاهلة يا ابني'],
  fromTeammate: ['الشاي ده من عند {name} يا باشا', '{name} باعتلك {drink}، بالهنا', 'دي هدية من {name}، اشرب وادعيله'],
  sentToTeammate: ['حاضر، هوصّل {drink} لـ{name}', 'من عنيا، {name} هيشرب {drink} دلوقتي'],
  teammateDrank: ['{name} شرب الشاي وبيقولك تسلم إيدك'],
} as const;

export type LineKind = keyof typeof LINES;

export function fill(line: string, vars: Record<string, string> = {}): string {
  return line.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

/**
 * Picks a line without repeating the last few, and stops a category from
 * talking again too soon so the characters never get annoying.
 */
export class Dialogue {
  private recent: string[] = [];
  private lastSaid = new Map<LineKind, number>();
  constructor(private rand: () => number = Math.random) {}

  canSay(kind: LineKind, cooldownMs: number, now = Date.now()) {
    const t = this.lastSaid.get(kind);
    return t === undefined || now - t >= cooldownMs;
  }

  pick(kind: LineKind, vars: Record<string, string> = {}, now = Date.now()): string {
    const all = LINES[kind] as readonly string[];
    const fresh = all.filter((l) => !this.recent.includes(l));
    const pool = fresh.length ? fresh : all;
    const line = pool[Math.floor(this.rand() * pool.length)];
    this.recent.push(line);
    if (this.recent.length > 6) this.recent.shift();
    this.lastSaid.set(kind, now);
    return fill(line, vars);
  }
}

export type DayPart = 'morning' | 'day' | 'evening' | 'lateNight';
export function dayPart(hour: number): DayPart {
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 18) return 'day';
  if (hour >= 18 && hour < 23) return 'evening';
  return 'lateNight';
}
