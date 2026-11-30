export type HairStyle = 'short' | 'long' | 'curly' | 'bald';

export type Gender = 'male' | 'female';

export interface AvatarConfig {
  /** Optional so teammates on an older version still validate. Missing means male. */
  gender?: Gender;
  hairStyle: HairStyle;
  hair: string;
  skin: string;
  shirt: string;
  pants: string;
  shoes: string;
  glasses: boolean;
  beard: boolean;
}

export interface Settings {
  name: string;
  teamCode: string;
  avatar: AvatarConfig;
  scale: number;
  showSayed: boolean;
  showTeam: boolean;
  dialogue: boolean;
  sound: boolean;
  offerEveryMinutes: number;
  launchAtLogin: boolean;
  /** false: characters live on the desktop, behind app windows. true: they float above everything. */
  alwaysOnTop: boolean;
  /** A pretend teammate that lives only on this machine, for trying the team features alone. */
  demoTeammate: boolean;
  /** Name the user gives the pretend teammate. Empty means the default name. */
  demoName: string;
  paused: boolean;
  positions: { cartX: number | null; meX: number | null };
}

export interface Peer {
  id: string;
  name: string;
  avatar: AvatarConfig;
  online: boolean;
  lastSeen: number;
}

export const DRINKS = ['tea', 'mint', 'coffee', 'coffeeMedium', 'coffeePlain', 'anise', 'hibiscus'] as const;
export type Drink = (typeof DRINKS)[number];

export const DRINK_LABELS: Record<Drink, string> = {
  tea: 'شاي',
  mint: 'شاي بالنعناع',
  coffee: 'قهوة',
  coffeeMedium: 'قهوة مظبوط',
  coffeePlain: 'قهوة سادة',
  anise: 'ينسون',
  hibiscus: 'كركديه',
};

/** Ready-made messages. Only the index travels over the network, never free text. */
export const PRESET_MESSAGES = [
  'تعالى نشرب شاي',
  'الاجتماع بدأ',
  'إنت فين يا عم؟',
  'تسلم إيدك',
  'يلا نتغدى',
  'صباح الفل',
  'برافو عليك',
  'محتاجك دقيقة',
] as const;

/** Events the main process pushes to the overlay. */
export type OverlayEvent =
  | { kind: 'settings'; settings: Settings }
  | { kind: 'peers'; peers: Peer[] }
  | { kind: 'drinkReceived'; fromId: string; fromName: string; drink: Drink }
  | { kind: 'messageReceived'; fromId: string; fromName: string; messageIndex: number }
  | { kind: 'textReceived'; fromId: string; fromName: string; text: string }
  | { kind: 'drankAck'; fromId: string; fromName: string; drink: Drink }
  | { kind: 'paused'; paused: boolean }
  | { kind: 'resetPositions' }
  | { kind: 'userIdle'; idle: boolean }
  | { kind: 'update'; version: string; ready: boolean };

export const DEFAULT_AVATAR: AvatarConfig = {
  gender: 'male',
  hairStyle: 'short',
  hair: '#3B2416',
  skin: '#E0A878',
  shirt: '#1D9E75',
  pants: '#2F4A7A',
  shoes: '#F1EFE8',
  glasses: false,
  beard: false,
};

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  teamCode: '',
  avatar: DEFAULT_AVATAR,
  scale: 3,
  showSayed: true,
  showTeam: true,
  dialogue: true,
  sound: true,
  offerEveryMinutes: 20,
  launchAtLogin: false,
  alwaysOnTop: false,
  demoTeammate: false,
  demoName: '',
  paused: false,
  positions: { cartX: null, meX: null },
};
