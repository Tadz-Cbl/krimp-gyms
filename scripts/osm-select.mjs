// Chooses, among the places downloaded by osm-download.mjs, the indoor gyms open to visitors, and adds to gyms/*.csv those that are not there.
// It never changes nor removes a line, and never brings back a gym that someone removed: what people did by hand stays.
// Anything left out is written in private/osm/<code>.out.txt with the reason.
// Usage: node scripts/osm-select.mjs [be nl ...]. An id left out by mistake is added anyway when it is given too: osm-select.mjs be on123456
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { COUNTRIES } from '../src/countries.js';
import { checkFile } from '../src/check.js';
import { distance, plain, readCountry, writeCountry } from '../src/gyms.js';
import { execFileSync } from 'node:child_process';
import { detail, isTown, latin, nameOf, reason, tidyTown, townOf, website } from '../src/osm.js';

// the gyms that people removed: those of the history of the repository, those removed just now, and the places refused before the first version
const REFUSED = readFileSync(new URL('refused.txt', import.meta.url), 'utf8').match(/^o[nwr]\d+/gm) || [];
const git = (...args) => { try { return execFileSync('git', args, { cwd: new URL('..', import.meta.url), encoding: 'utf8', maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };
const removedFrom = code => new Set([...REFUSED, ...[...git('log', '--format=', '-p', '--no-ext-diff', '--', `gyms/${code}.csv`).matchAll(/^-(o[nwr]\d+),/gm), ...git('show', `HEAD:gyms/${code}.csv`).matchAll(/^(o[nwr]\d+),/gm)].map(m => m[1])]);

// two gyms can be next door: each then has its own website, or its own hours
const tells = gym => gym.website || gym.hours;
const host = gym => new URL(gym.website).hostname.replace(/^www\./, '');
const asked = process.argv.slice(2).filter(a => a in COUNTRIES), forced = new Set(process.argv.slice(2).filter(a => /^o[nwr]\d+$/.test(a)));
for (const code of asked.length ? asked : Object.keys(COUNTRIES)) {
  const source = new URL(`../private/osm/${code}.json`, import.meta.url);
  if (!existsSync(source)) { console.log(`${code}: not downloaded`); continue; }
  const target = new URL(`../gyms/${code}.csv`, import.meta.url);
  if (existsSync(target) && checkFile(code, readFileSync(target, 'utf8')).errors.length) { console.log(`${code}: npm run check first, gyms/${code}.csv has errors`); process.exitCode = 1; continue; }
  const elements = JSON.parse(readFileSync(source, 'utf8')).elements.map(e => ({ ...e, lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon }));
  const towns = elements.filter(isTown), known = readCountry(code), past = removedFrom(code), added = [], out = [];
  for (const e of elements.filter(e => !isTown(e)).sort((a, b) => detail(b.tags) - detail(a.tags) || a.id - b.id)) {
    const id = `o${e.type[0]}${e.id}`, tags = e.tags, town = townOf(e, towns);
    const gym = {
      id, name: nameOf(tags)?.replace(/\s+/g, ' ').trim(), city: (latin(tags['addr:city']) && tidyTown(tags['addr:city'])) || (town ? nameOf(town.tags) : ''),
      lat: Number(e.lat?.toFixed(5)), lon: Number(e.lon?.toFixed(5)), website: website(tags), hours: tags.opening_hours,
    };
    // the same gym drawn twice: a building and a point inside it
    const twin = [...known, ...added].find(k => k.id === id || (distance(k, gym) < 0.4 && (plain(k.name).includes(plain(gym.name)) || plain(gym.name).includes(plain(k.name)))) || (distance(k, gym) < 0.06 && (!tells(gym) || !tells(k) || (gym.website && k.website && host(gym) === host(k)))));
    const why = (!forced.has(id) && (reason(tags) || (past.has(id) && !known.some(k => k.id === id) && 'refused or removed by hand before'))) || (twin && (twin.id === id ? 'known' : `same as ${twin.id} ${twin.name}`)) || (!gym.city && 'no town found');
    if (why) out.push(`${why}\t${id}\t${tags.name || ''}\t${tags.sport}\t${tags.leisure || ''}\t${gym.website}`); else added.push(gym);
  }
  // France needs the department, which OpenStreetMap does not give: its candidates are only shown
  if (code === 'fr') for (const gym of added) console.log(`candidate\t${gym.id}\t${gym.name}\t${gym.city}\t${gym.website}`);
  else if (added.length) writeCountry(code, [...known, ...added]);
  writeFileSync(new URL(`../private/osm/${code}.out.txt`, import.meta.url), out.sort().join('\n') + '\n');
  console.log(`${code}: ${known.length} known, ${added.length} added, ${out.filter(l => !l.startsWith('known')).length} left out`);
}
