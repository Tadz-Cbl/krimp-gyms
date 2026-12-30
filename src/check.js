// What the files of gyms/ must respect. Every message says what to do: many people who add a gym do not write code.
// An error stops the change. A note does not: it is for the person who reads the change before accepting it.
import { COUNTRIES } from './countries.js';
import { readRows } from './csv.js';
import { COLUMNS, distance, plain, textOf } from './gyms.js';

export const ID = /^(o[nwr]\d{1,14}|(?=.{4,40}$)x-[a-z0-9]+(-[a-z0-9]+)*)$/;
// the three gyms that Krimp opened before the directory existed
const FIRST = new Set(['the-roof-toulouse', '7c08e3b087677373', 'f7718b9b0e14854f']);
const DEPARTMENT = /^(0[1-9]|[1-8]\d|9[0-5]|2[AB]|97[1-6])$/;
const TRACKING = /[?&](utm_\w+|fbclid|gclid)=/i;
const MAP = /^(maps\.|www\.google\.|google\.|goo\.gl|g\.page|share\.google|maps\.app\.goo\.gl)/i;
const REMOVED_AT_ONCE = 5, FAR = 1, NEAR = 0.1; // km

/** An id to propose for a gym that is not on OpenStreetMap: x-<name>-<town>. Empty when the name has no Latin letter. */
export function idFor({ name, city }) {
  const words = [...new Set(plain(`${name} ${city}`).replace(/[^a-z0-9 ]/g, '').split(' ').filter(Boolean))];
  while (words.length > 1 && words.join('-').length > 38) words.pop();
  const id = `x-${words.join('-').slice(0, 38)}`;
  return ID.test(id) ? id : '';
}
const useId = gym => (idFor(gym) ? `use "${idFor(gym)}"` : 'write x- then the name and the town in small Latin letters, like x-example-gym-gent');

function problemsOfText(what, text, max) {
  const list = [];
  if (text.length > max) list.push(`the ${what} is longer than ${max} characters`);
  if (/[<>\p{Cc}\p{Cf}]/u.test(text)) list.push(`the ${what} holds < or >, a line break or an invisible character: type it again by hand`);
  if (/^[=@]|^[+-].*\(/.test(text)) list.push(`the ${what} cannot start with ${text[0]}`);
  if (/@\s*[\w-]+\.\w/.test(text) || /(\d[\s./()-]*){9}/.test(text)) list.push(`the ${what} holds a mail address or a phone number: remove it`);
  return list;
}

function problemsOfWebsite(website) {
  let url; try { url = new URL(website); } catch { /* told below */ }
  if (!url || !/^https?:\/\/[^\s"<>\\]+$/.test(website) || !/\.[a-z][a-z0-9-]+$/i.test(url.hostname) || url.username || url.password) return [`the website must start with https:// and hold no space nor quote: found "${website.slice(0, 80)}"`];
  if (website.length > 200) return ['the website is longer than 200 characters: give the first page of the gym'];
  if (MAP.test(url.hostname)) return ['the website must be the page of the gym, not a map'];
  return TRACKING.test(website) ? ['remove what follows the "?" in the website, it only tracks people'] : [];
}

function problemsOfGym(gym, code) {
  const [country, south, west, north, east] = COUNTRIES[code], list = [];
  if (!gym.id) list.push(`the id is missing: ${useId(gym)}`);
  else if (!ID.test(gym.id) && !FIRST.has(gym.id)) list.push(`the id "${gym.id.slice(0, 60)}" is not written as expected: ${useId(gym)}`);
  if (gym.name.length < 2) list.push('the name is missing');
  if (gym.city.length < 2) list.push('the town is missing');
  list.push(...problemsOfText('name', gym.name, 80), ...problemsOfText('town', gym.city, 80), ...problemsOfText('region', gym.region, 40));
  if (code === 'fr' && !DEPARTMENT.test(gym.region)) list.push('in France, the region is the number of the department: 31, 2A, 974');
  // the box is the one of the mainland: Guadeloupe or Réunion are elsewhere
  const overseas = code === 'fr' && gym.region.startsWith('97');
  for (const [name, min, max] of [['lat', south, north], ['lon', west, east]]) {
    if (!/^-?\d{1,3}\.\d{3,8}$/.test(gym[name])) list.push(`${name} must be a number with a point and at least 3 decimals, like 43.60174: found "${gym[name].slice(0, 40)}"`);
    else if (!overseas && (gym[name] < min || gym[name] > max)) list.push(`${name} ${gym[name]} is outside ${country}: are lat and lon the right way round?`);
  }
  if (gym.website) list.push(...problemsOfWebsite(gym.website));
  return list;
}

function problemOfCells(cells) {
  const quotes = 'A name with a comma goes between quotes: "Bloc, the gym"';
  if (cells.length === 1 && /[;\t]/.test(cells[0])) return 'the cells must be separated with commas';
  if (cells.length > COLUMNS.length) return `${cells.length} cells instead of ${COLUMNS.length}. ${quotes}`;
  if (cells.length < COLUMNS.length) return `${cells.length} cells instead of ${COLUMNS.length}: an empty cell keeps its comma, so two commas in a row when there is no region, and one at the end when there is no website`;
  // seven cells all the same: a comma in the name and no website
  return /^-?\d+\.\d+$/.test(cells[6]) ? `one comma too many. ${quotes}` : '';
}

/** One file: { errors, notes, gyms, unreadable }. errors and notes: [{ file, line, text }]. */
export function checkFile(code, content) {
  const file = `gyms/${code}.csv`, errors = [], notes = [], say = (list, line, text) => list.push({ file, line, text });
  const stop = (line, text) => { say(errors, line, text); return { errors, notes, gyms: [], unreadable: true }; };
  if (!/^[a-z]{2}$/.test(code)) return stop(1, 'the name of the file must be the two small letters of the country, like be.csv');
  if (!Object.hasOwn(COUNTRIES, code)) return stop(1, 'this country is not in src/countries.js yet: open an issue');
  if (content.includes('\uFFFD')) return stop(content.slice(0, content.indexOf('\uFFFD')).split('\n').length, 'the accents are lost: save the file as UTF-8');
  const [header, ...rows] = readRows(content);
  if (header?.cells.join() !== COLUMNS.join()) return stop(1, /[;\t]/.test(header?.cells[0] || '')
    ? 'the cells must be separated with commas: in a spreadsheet, save as "CSV UTF-8 (comma)"' : `the first line must stay ${COLUMNS.join()}`);
  const gyms = [];
  let broken = false;
  for (const { line, cells, quote } of rows) {
    const wrong = quote === 'open' ? 'a quote " is opened and never closed on this line' : quote ? 'the whole name goes between quotes, and a quote inside is written twice: "The ""Bloc"" gym"' : problemOfCells(cells);
    if (wrong) { say(errors, line, wrong); broken = true; continue; }
    const gym = Object.fromEntries(COLUMNS.map((name, i) => [name, cells[i]])), problems = problemsOfGym(gym, code);
    for (const text of problems) say(errors, line, text);
    gyms.push({ ...gym, line, code, file, lat: Number(gym.lat), lon: Number(gym.lon) });
    if (/\p{Script=Latin}/u.test(gym.name) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(gym.name)) say(notes, line, `"${gym.name}" mixes two alphabets: some letters only look right`);
    if (!problems.length && gym.website && /(^|\.)xn--/.test(new URL(gym.website).hostname)) say(notes, line, `the address of the website has unusual letters: ${gym.website}`);
  }
  gyms.forEach((a, i) => gyms.slice(0, i).forEach(b => {
    if (a.id && a.id === b.id) say(errors, a.line, `the id "${a.id}" is already on line ${b.line}`);
    else if (distance(a, b) < 0.3 && plain(a.name) === plain(b.name)) say(errors, a.line, `"${a.name}" is already on line ${b.line}`);
    else if (distance(a, b) < 0.05 || (distance(a, b) < 1 && plain(a.name) === plain(b.name))) say(notes, a.line, `"${a.name}" is ${Math.round(distance(a, b) * 1000)} m from "${b.name}" (line ${b.line}): the same gym?`);
  }));
  return { errors, notes, gyms, unreadable: broken, tidy: errors.length > 0 || content === textOf(gyms) };
}

const hostOf = gym => { try { return new URL(gym.website).hostname.replace(/^www\./, ''); } catch { return ''; } };

// what a change does to the gyms that were there: climbers are attached to the id of their gym
function compare(files, before, results, add) {
  const old = Object.entries(before).flatMap(([code, content]) => checkFile(code, content).gyms), now = Object.values(results).flatMap(r => r.gyms);
  const oldById = new Map(old.map(g => [g.id, g])), nowById = new Map(now.map(g => [g.id, g]));
  const accept = 'If it is true, say so in the pull request, with a link: a maintainer can accept it';
  for (const gym of now) {
    const was = oldById.get(gym.id);
    if (!was) continue;
    const km = distance(gym, was), renamed = plain(gym.name) !== plain(was.name), metres = `${Math.round(km * 1000)} m`;
    const owner = renamed && old.find(g => g.id !== gym.id && plain(g.name) === plain(gym.name) && distance(g, gym) < 1);
    if (owner) add('errors', gym, `the id "${gym.id}" was the one of "${was.name}", and "${gym.name}" had "${owner.id}": each gym keeps its own id`);
    else if (km > FAR) add('errors', gym, `"${was.name}" moves ${Math.round(km)} km away. A new gym needs a line and an id of its own. ${accept}`);
    else if (km > NEAR && renamed && plain(gym.city) !== plain(was.city)) add('errors', gym, `"${was.name}, ${was.city}" becomes "${gym.name}, ${gym.city}". A new gym needs a line and an id of its own. ${accept}`);
    else if (renamed) add('notes', gym, `"${was.name}", ${was.city} becomes "${gym.name}", ${gym.city}: a new name for the same gym?`);
    if (km > NEAR && km <= FAR) add('notes', gym, `"${gym.name}" moves ${metres} away: did it really move?`);
    if (was.website && hostOf(gym) !== hostOf(was)) add('notes', gym, `the website of "${gym.name}" goes from ${was.website} to ${gym.website || 'nothing'}`);
  }
  const removed = {}; let count = 0;
  for (const gone of old.filter(g => !nowById.has(g.id) && !results[g.code]?.unreadable)) {
    if (!(gone.code in files)) { removed[gone.code] = (removed[gone.code] || 0) + 1; continue; }
    const fresh = now.filter(g => !oldById.has(g.id)), alike = (a, b) => plain(a) === plain(b), partly = (a, b) => plain(a).includes(plain(b)) || plain(b).includes(plain(a));
    const same = fresh.find(g => (distance(g, gone) < 2 && (alike(g.name, gone.name) || (g.website && g.website === gone.website))) || (distance(g, gone) < NEAR && partly(g.name, gone.name)));
    const near = fresh.find(g => distance(g, gone) < 0.3);
    if (same) add('errors', same, `the id of "${gone.name}" changed from "${gone.id}" to "${same.id}": put "${gone.id}" back, an id never changes`);
    else if (near) add('notes', near, `"${near.name}" takes the place of "${gone.name}" (${gone.id}): another gym? If it is only a new name, the id must stay`);
    else add('notes', { file: gone.file, line: 1 }, `"${gone.name}", ${gone.city} (${gone.id}) is removed: is it closed for good?`);
    if (!same) count++;
  }
  for (const [code, gone] of Object.entries(removed)) add('errors', { file: `gyms/${code}.csv`, line: 1 }, `the whole file is gone, with ${gone} gyms`);
  if (count > REMOVED_AT_ONCE) add('errors', { file: 'gyms', line: 1 }, `${count} gyms are removed at once: ${REMOVED_AT_ONCE} at most. ${accept}`);
  return gym => { const was = oldById.get(gym.id); return !was || COLUMNS.some(name => gym[name] !== was[name]); };
}

/** Every file together. files: { be: 'text of gyms/be.csv' }; before: the same files before the change, when they are known. */
export function checkAll(files, before) {
  const results = Object.fromEntries(Object.entries(files).map(([code, content]) => [code, checkFile(code, content)]));
  const all = { errors: Object.values(results).flatMap(r => r.errors), notes: Object.values(results).flatMap(r => r.notes) };
  const add = (list, { file, line }, text) => all[list].push({ file, line, text }), gyms = Object.values(results).flatMap(r => r.gyms), seen = new Map();
  for (const gym of gyms) {
    const other = seen.get(gym.id);
    if (other && other.code !== gym.code) add('errors', gym, `the id "${gym.id}" is already in ${other.file}`);
    else seen.set(gym.id, gym);
  }
  // the same gym on both sides of a border
  gyms.forEach((a, i) => gyms.slice(0, i).forEach(b => { if (a.code !== b.code && Math.abs(a.lat - b.lat) < 0.01 && distance(a, b) < 0.3 && a.id !== b.id) add('notes', a, `"${a.name}" is ${Math.round(distance(a, b) * 1000)} m from "${b.name}" of ${b.file}: the same gym?`); }));
  const untidy = Object.keys(results).filter(code => !results[code].tidy);
  if (!before) return { ...all, count: gyms.length, untidy };
  // what the change does comes first, and what was already there is not told again
  const standing = all.notes; all.notes = [];
  const changed = compare(files, before, results, add), lines = new Set(gyms.filter(changed).map(g => `${g.file}:${g.line}`));
  all.notes.push(...standing.filter(n => lines.has(`${n.file}:${n.line}`)));
  return { ...all, count: gyms.length, untidy };
}
