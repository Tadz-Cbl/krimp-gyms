// npm run build: dist/gyms.json, the whole directory in one file for an app. Empty cells are left out.
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { readCountry } from '../src/gyms.js';

const gyms = readdirSync(new URL('../gyms/', import.meta.url)).filter(f => f.endsWith('.csv')).flatMap(f => {
  const country = f.slice(0, 2).toUpperCase();
  return readCountry(f.slice(0, -4)).map(({ id, name, city, region, lat, lon, website }) => ({ id, name, city, ...(region && { region }), country, lat, lon, ...(website && { website }) }));
});
mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/gyms.json', import.meta.url), JSON.stringify({ license: 'ODbL-1.0', attribution: '© OpenStreetMap contributors, Krimp gyms contributors', gyms }) + '\n');
console.log(`dist/gyms.json: ${gyms.length} gyms`);
