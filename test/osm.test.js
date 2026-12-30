import test from 'node:test';
import assert from 'node:assert/strict';
import { isTown, nameOf, reason, tidyTown, townOf, website } from '../src/osm.js';

const gym = tags => ({ sport: 'climbing', leisure: 'sports_centre', ...tags });

test('chosen: indoor gyms open to visitors', () => {
  for (const tags of [
    { name: 'Boulderhalle Example' }, { name: 'Level 8', website: 'https://example.com' }, { name: 'Klimzaal Example', indoor: 'yes' },
    { name: 'Stuntwerk Example', sport: 'climbing;parkour;ninja;fitness;yoga', website: 'https://example.com' }, { name: 'Example Climbing', building: 'industrial', leisure: undefined },
  ]) assert.equal(reason(gym(tags)), '', tags.name);
});
test('left out: everything else', () => {
  for (const [tags, why] of [
    [{}, 'no name'], [{ name: 'Kletterwald Example', website: 'https://example.com' }, 'another activity'], [{ name: 'Mordor', 'climbing:boulder': 'yes' }, 'nothing shows that people are welcomed there'],
    [{ name: 'Example-Weg (6+)' }, 'a crag or a route'], [{ name: 'Falesia di Example' }, 'a crag or a route'], [{ name: 'Example Wall', website: 'https://www.thecrag.com/x' }, 'a crag or a route'],
    [{ name: 'Rocódromo Parque Example' }, 'a wall on its own'], [{ name: 'Boulderhalle Example', access: 'private' }, 'private'], [{ name: 'Example Boulderpark', website: 'https://example.com' }, 'outdoors'],
    [{ name: 'Example Leisure Centre', website: 'https://example.com' }, 'a sports hall'], [{ name: 'Gymnase Example', building: 'yes' }, 'a sports hall'], [{ name: "Clip 'n Climb Example", website: 'https://example.com' }, 'a game for children'],
    [{ name: 'Example Arena', sport: 'tennis;climbing;soccer;squash', website: 'https://example.com' }, 'sports centre'], [{ name: 'Boulderhalle' }, 'the name says only what it is'],
  ]) assert.equal(reason(gym(tags)), why, tags.name);
});
test('the town: a city from further than a village, never a crag that is drawn as a place', () => {
  const place = (name, kind, lat, type = 'node', more = {}) => ({ type, lat, lon: 4, tags: { name, place: kind, ...more } });
  const all = [place('Cityville', 'city', 50.05), place('Littleham', 'village', 50.02), place('Crag', 'locality', 50, 'way', { sport: 'climbing' }), { type: 'node', lat: 50, lon: 4, tags: { name: 'Gym', sport: 'climbing' } }];
  const towns = all.filter(isTown);
  assert.deepEqual(towns.map(t => t.tags.name), ['Cityville', 'Littleham']);
  assert.equal(townOf({ lat: 50, lon: 4 }, towns).tags.name, 'Cityville');
  assert.equal(townOf({ lat: 50.02, lon: 4 }, towns).tags.name, 'Littleham');
  assert.equal(townOf({ lat: 50, lon: 4 }, []), undefined);
});
test('names and towns people can read', () => {
  assert.equal(nameOf({ name: 'Скалодром', 'name:en': 'Example Wall' }), 'Example Wall');
  for (const [from, to] of [['BARCELONA', 'Barcelona'], ['Vihti/Otalampi', 'Vihti'], ['Alacant / Alicante', 'Alacant / Alicante'], ['Praha 5', 'Praha'], ["L'Hospitalet", "L'Hospitalet"]]) assert.equal(tidyTown(from), to);
});
test('websites', () => {
  assert.equal(website({ website: 'example.com' }), 'https://example.com');
  assert.equal(website({ 'contact:website': 'https://example.com/a/; https://other.example' }), 'https://example.com/a');
  for (const bad of [{}, { website: 'none' }, { website: 'javascript:alert(1)' }]) assert.equal(website(bad), '');
});
