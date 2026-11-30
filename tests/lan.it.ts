// Integration check: copies of the app on one machine find each other and trade a drink and a message.
//   A and B have the private code SSGIT-TEA, and C has another code: C must stay invisible to A.
//   D and E have no code: they must see each other, and nobody with a code may see them.
import { Lan } from '../src/main/lan';
import { effectiveTeamCode } from '../src/shared/protocol';
import { DEFAULT_AVATAR } from '../src/shared/types';
const id = (c: string) => c.repeat(32).slice(0, 32);
const peer = (c: string, name: string) => new Lan(id(c), () => ({ name, avatar: DEFAULT_AVATAR }));
const [a, b, c, d, e] = [peer('a', 'عمر'), peer('b', 'أحمد'), peer('c', 'غريب'), peer('d', 'منى'), peer('e', 'كريم')];
const log = (...x: unknown[]) => console.log(...x);
const bad: string[] = [];
let privateDone = false, openDone = false;

a.on('hello', (from, name) => { log('A sees', name); if (from !== id('b')) bad.push('A saw ' + name); });
b.on('hello', (from, name) => { log('B sees', name); if (from !== id('a')) bad.push('B saw ' + name); });
d.on('hello', (from, name) => { log('D sees', name); if (from !== id('e')) bad.push('D saw ' + name); });
c.on('hello', (from, name) => bad.push('C saw ' + name));
b.on('drink', (from, drink) => { log('B got drink', drink); b.send(id('a'), { type: 'drank', drink }); });
a.on('drank', (from, drink) => { log('A got thanks for', drink); a.send(id('b'), { type: 'text', text: 'الاجتماع اتأجل ساعة' }); });
b.on('text', (from, text) => { log('B got typed message:', text); privateDone = true; check(); });
e.on('drink', (from, drink) => { log('E (no code) got drink', drink, 'from D'); openDone = true; check(); });

await a.start(effectiveTeamCode('SSGIT-TEA'));
await b.start(effectiveTeamCode('ssgit-tea'));
await c.start(effectiveTeamCode('OTHER-TEAM'));
await d.start(effectiveTeamCode(''));
await e.start(effectiveTeamCode(''));
const t1 = setInterval(() => { if (a.send(id('b'), { type: 'drink', drink: 'mint' })) clearInterval(t1); }, 300);
const t2 = setInterval(() => { if (d.send(id('e'), { type: 'drink', drink: 'tea' })) clearInterval(t2); }, 300);
const timeout = setTimeout(() => finish(1, 'timed out'), 20000);

function check() {
  if (privateDone && openDone) setTimeout(() => finish(0), 2500); // give strangers a moment to (wrongly) show up
}
async function finish(code: number, why = '') {
  clearTimeout(timeout);
  if (bad.length) { log('FAIL:', bad.join(', ')); code = 1; }
  await Promise.all([a, b, c, d, e].map((p) => p.stop()));
  log(code ? 'FAILED ' + why : 'PASSED');
  process.exit(code);
}
