// Reads and writes the files of gyms/: one CSV per country, one line per gym.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { readRows, writeCsv } from './csv.js';

export const COLUMNS = ['id', 'name', 'city', 'region', 'lat', 'lon', 'website'];
const file = code => new URL(`../gyms/${code}.csv`, import.meta.url);

/** Without accents, capitals nor punctuation: to compare two names. */
export const plain = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/ł/g, 'l').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const rad = degrees => degrees * Math.PI / 180;
/** Distance between two places, in km. */
export const distance = (a, b) => 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(
  Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2)));

/** What is in gyms/: the codes of the countries, and the names that have nothing to do there. */
export function listFolder(folder = new URL('../gyms/', import.meta.url)) {
  const all = readdirSync(folder, { withFileTypes: true }).filter(f => f.name !== 'LICENSE.md' && !f.name.startsWith('.'));
  const good = f => f.isFile() && /^[a-z]{2}\.csv$/.test(f.name);
  return { codes: all.filter(good).map(f => f.name.slice(0, 2)), others: all.filter(f => !good(f)).map(f => f.name) };
}

/** The gyms of a country, coordinates as numbers. */
export const readCountry = code => (existsSync(file(code)) ? readRows(readFileSync(file(code), 'utf8')).slice(1) : [])
  .map(({ cells }) => Object.fromEntries(COLUMNS.map((name, i) => [name, cells[i] ?? '']))).map(gym => ({ ...gym, lat: Number(gym.lat), lon: Number(gym.lon) }));

// by town then by name: two people who add two gyms rarely touch the same place of the file
export const order = (a, b) => plain(a.city).localeCompare(plain(b.city), 'en') || plain(a.name).localeCompare(plain(b.name), 'en', { numeric: true }) || (a.id < b.id ? -1 : 1);
// five decimals are about a metre: 50.45 is written 50.45000, so that nobody takes it for a rough place
const written = n => n.toFixed(Math.max(5, (String(n).split('.')[1] || '').length));
export const textOf = gyms => writeCsv(COLUMNS, [...gyms].sort(order).map(gym => ({ ...gym, lat: written(gym.lat), lon: written(gym.lon) })));
export const writeCountry = (code, gyms) => writeFileSync(file(code), textOf(gyms));
