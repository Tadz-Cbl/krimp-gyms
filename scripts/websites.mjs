// Finds the gyms whose website is gone, often a gym that closed or changed its name, and those whose website never mentions climbing.
// It changes nothing, it only says where to look: a page can also be empty for a robot.
// Usage: node scripts/websites.mjs [be nl ...]
import { listFolder, readCountry } from '../src/gyms.js';

const asked = process.argv.slice(2), codes = asked.length ? asked : listFolder().codes;
const gyms = codes.flatMap(code => readCountry(code).filter(g => g.website).map(g => ({ ...g, code }))), queue = [...gyms], gone = [], silent = [];

const CLIMBING = /climb|bould|escal|grimp|\bbloc|kletter|klettr|klim|klatr|buldr|klätt|arrampic|wspin|ściank|lezec|lezen|lezení|bulder|mászó|falmász|kiipei|boulder|ronimi|laipio|kāpš|penja|plez|cățăr|catar|скел|скал|αναρρ|roc[oòó]drom|seinä/i;

async function problem(url) {
  try {
    const answer = await fetch(url, { signal: AbortSignal.timeout(7000), headers: { 'user-agent': 'Mozilla/5.0 (gym directory link check)' } });
    const page = await answer.text();
    if ([404, 410].includes(answer.status)) return `answers ${answer.status}`;
    return answer.ok && page.length > 3000 && !CLIMBING.test(page + url) ? 'never mentions climbing' : '';
  } catch (e) {
    const code = e.cause?.code || e.name;
    // slow, refusing robots or a bad certificate: the site exists
    if (code === 'ENOTFOUND') return 'the address no longer exists';
    silent.push(url);
    return '';
  }
}
await Promise.all(Array.from({ length: 25 }, async () => {
  for (let gym; (gym = queue.shift());) { const why = await problem(gym.website); if (why) gone.push(`gyms/${gym.code}.csv: ${gym.name}, ${gym.city}: ${gym.website} ${why}`); }
}));
console.log(gone.sort().join('\n') + `\n${gone.length} of ${gyms.length} websites to look at. ${silent.length} did not answer in time or refused: nothing is said about them.`);
process.exit(0);
