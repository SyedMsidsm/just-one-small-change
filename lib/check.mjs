// node lib/check.mjs  -> one real call of each job; prints results, never the key
import { mystery, floorLines, ruin } from './ai.js';
for (const [name, f] of [['story', () => mystery('a website for a bakery')], ['floor', () => floorLines('boss', 'a website for a bakery', 'said No four times')], ['friend', () => ruin('Feed my cat on Saturday')]]) {
  const t = Date.now();
  const out = await f();
  console.log(name, `${(Date.now() - t) / 1000}s`, out ? JSON.stringify(out) : 'FAILED');
}
