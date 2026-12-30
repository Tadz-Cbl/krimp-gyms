// Downloads the climbing gyms of OpenStreetMap, one file per country in private/osm/ (not committed), with the towns around them.
// Usage: node scripts/osm-download.mjs [be nl ...]. Without a country: those not downloaded yet. Two requests at a time: Overpass is a shared free server.
// When it is down, OVERPASS=<address of another public server> (https://wiki.openstreetmap.org/wiki/Overpass_API lists them).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { COUNTRIES } from '../src/countries.js';

const folder = new URL('../private/osm/', import.meta.url), file = code => new URL(`${code}.json`, folder);
mkdirSync(folder, { recursive: true });
const asked = process.argv.slice(2), queue = asked.length ? asked : Object.keys(COUNTRIES).filter(code => !existsSync(file(code)));
const SPORT = '["sport"~"(^|[;, ])(climbing|bouldering)([;, ]|$)"][!"natural"][!"climbing"][!"shop"]';
const query = code => `[out:json][timeout:180];area["ISO3166-1"="${code.toUpperCase()}"]["admin_level"="2"]->.a;
(nwr${SPORT}["leisure"~"^(sports_centre|fitness_centre|sports_hall)$"](area.a);nwr${SPORT}["leisure"!~"."]["indoor"="yes"](area.a);nwr${SPORT}["leisure"!~"."]["building"](area.a);)->.g;
.g out tags center;node(around.g:9000)["place"~"^(city|town|village)$"]["name"];out;`;
const SERVER = process.env.OVERPASS || 'https://overpass-api.de/api/interpreter';
const wait = ms => new Promise(ok => setTimeout(ok, ms));

async function download(code) {
  for (let i = 0; i < 5; i++) {
    const answer = await fetch(SERVER, { signal: AbortSignal.timeout(200000), method: 'POST', headers: { 'user-agent': 'gym-directory-build/0.1' }, body: new URLSearchParams({ data: query(code) }) }).catch(e => ({ status: e.message }));
    if (answer.ok) {
      const data = await answer.json();
      if (!data.remark) { writeFileSync(file(code), JSON.stringify(data)); console.log(`${code}: ${data.elements.filter(e => !e.tags.place).length} places, ${data.elements.length} elements`); return; }
      console.log(`${code}: ${data.remark}`);
    } else console.log(`${code}: ${answer.status}, again in ${10 * (i + 1)} s`);
    await wait(10000 * (i + 1));
  }
  console.log(`${code}: FAILED`); process.exitCode = 1;
}
const worker = async () => { while (queue.length) { await download(queue.shift()); await wait(1000); } };
await Promise.all([worker(), worker()]);
