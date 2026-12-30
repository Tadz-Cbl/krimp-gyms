// npm run build: dist/gyms.json, the whole directory in one file for an app. Empty cells are left out.
import { mkdirSync, writeFileSync } from 'node:fs';
import { listFolder, readCountry } from '../src/gyms.js';

const gyms = listFolder().codes.flatMap(code => {
  const country = code.toUpperCase();
  return readCountry(code).map(({ id, name, city, region, lat, lon, website }) => ({ id, name, city, ...(region && { region }), country, lat, lon, ...(website && { website }) }));
});
mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/gyms.json', import.meta.url), JSON.stringify({ license: 'ODbL-1.0', attribution: '© OpenStreetMap contributors, Krimp gyms contributors', gyms }) + '\n');
console.log(`dist/gyms.json: ${gyms.length} gyms`);
