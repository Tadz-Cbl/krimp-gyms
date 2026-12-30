import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { COUNTRIES } from '../src/countries.js';
import { checkAll, checkFile, idFor, ID } from '../src/check.js';
import { COLUMNS, distance, listFolder, plain, textOf } from '../src/gyms.js';

const HEADER = COLUMNS.join(',') + '\n';
const GOOD = 'x-example-gym-gent,Example Gym,Gent,,51.03169,3.75769,https://example.com\n';
const OTHER = 'on1,Other Bloc,Brugge,,51.20609,3.24313,\n';
const say = list => list.map(e => `line ${e.line}: ${e.text}`).join('\n');
const errorsOf = (line, code = 'be') => say(checkFile(code, HEADER + line).errors);
const change = (from, to) => { const { errors, notes } = checkAll({ be: HEADER + to }, { be: HEADER + from }); return { errors: say(errors), notes: say(notes) }; };

test('the files of gyms/ are good', () => {
  const { codes, others } = listFolder();
  const { errors, count } = checkAll(Object.fromEntries(codes.map(code => [code, readFileSync(new URL(`../gyms/${code}.csv`, import.meta.url), 'utf8')])));
  assert.deepEqual(others, []);
  assert.equal(say(errors), '');
  assert.ok(count > 1000);
});

const harmless = {
  'no website': HEADER + 'x-example-gym-gent,Example Gym,Gent,,51.03169,3.75769,\n',
  'a comma between quotes': HEADER + 'x-example-gym-gent,"Bloc, the gym",Gent,,51.03169,3.75769,\n',
  'quotes in the name': HEADER + 'x-example-gym-gent,"Hall ""Spider""",Gent,,51.03169,3.75769,\n',
  'an @ in the name': HEADER + 'x-example-gym-gent,Climb @ The Pool,Gent,,51.03169,3.75769,\n',
  'a name with an @ and a sign': HEADER + 'x-example-gym-gent,+4 Climb@Work,Gent,,51.03169,3.75769,\n',
  'no last line break': HEADER + GOOD.trim(),
  'Windows line ends': (HEADER + GOOD).replaceAll('\n', '\r\n'),
  'a byte order mark': '\uFEFF' + HEADER + GOOD,
  'blank lines, spaces around the cells': '\n' + HEADER.replace('\n', ' \n') + '\n' + GOOD.replaceAll(',', ' , ') + '\n\n',
};
for (const [what, text] of Object.entries(harmless)) test(`accepted: ${what}`, () => assert.equal(say(checkFile('be', text).errors), ''));

const wrong = {
  'no id': [',Example Gym,Gent,,51.03169,3.75769,', /line 2: the id is missing: use "x-example-gym-gent"/],
  'no id, a name in another alphabet': [',Скалодром,Київ,,51.03169,3.75769,', /write x- then the name and the town in small Latin letters/],
  'an id of one\'s own': ['Example_Gym,Example Gym,Gent,,51.03169,3.75769,', /use "x-example-gym-gent"/],
  'an id too long': [`x-${'a'.repeat(39)},Example Gym,Gent,,51.03169,3.75769,`, /not written as expected/],
  'an id too short for the app': ['x-a,Example Gym,Gent,,51.03169,3.75769,', /not written as expected/],
  'no name': ['x-example-gym,,Gent,,51.03169,3.75769,', /the name is missing/],
  'no town': ['x-example-gym,Example Gym,,,51.03169,3.75769,', /the town is missing/],
  'a mail address': ['x-example-gym,me@example.com,Gent,,51.03169,3.75769,', /mail address/],
  'a phone number': ['x-example-gym,Gym 0470 12 34 56,Gent,,51.03169,3.75769,', /phone number/],
  'HTML': ['x-example-gym,<b>Gym</b>,Gent,,51.03169,3.75769,', /type it again/],
  'an invisible character': ['x-example-gym,Gym\u202Emyg,Gent,,51.03169,3.75769,', /invisible/],
  'a spreadsheet formula': ['x-example-gym,=HYPERLINK(1),Gent,,51.03169,3.75769,', /cannot start with =/],
  'a very long town': [`x-example-gym,Gym,${'a'.repeat(90)},,51.03169,3.75769,`, /longer than 80/],
  'lat and lon swapped': ['x-example-gym,Example Gym,Gent,,3.75769,51.03169,', /right way round/],
  'a decimal comma': ['x-example-gym,Example Gym,Gent,,"51,03169","3,75769",', /with a point/],
  'a rough place': ['x-example-gym,Example Gym,Gent,,51.0,3.7,', /3 decimals/],
  'a comma in the name, no website': ['x-example-gym,Bloc, the gym,Gent,,51.03169,3.75769', /one comma too many.*between quotes/],
  'a comma in the name, a website': ['x-example-gym,Bloc, the gym,Gent,,51.03169,3.75769,https://example.com', /8 cells instead of 7.*between quotes/],
  'a region forgotten': ['x-example-gym,Example Gym,Gent,51.03169,3.75769,https://example.com', /6 cells instead of 7.*two commas in a row/],
  'semicolons': ['x-example-gym;Example Gym;Gent;;51.03169;3.75769;', /separated with commas/],
  'a quote never closed': ['x-example-gym,"Bloc,Gent,,51.03169,3.75769,', /never closed/],
  'a quote inside the name': ['x-example-gym,"Bloc" the gym,Gent,,51.03169,3.75769,', /written twice/],
  'accents lost': ['x-example-gym,Bloc \uFFFDt\uFFFD,Gent,,51.03169,3.75769,', /line 2: the accents are lost: save the file as UTF-8/],
};
for (const [what, [line, message]] of Object.entries(wrong)) test(`refused, with what to do: ${what}`, () => assert.match(errorsOf(line + '\n'), message));

test('websites: only a plain address of the gym', () => {
  for (const bad of ['example.com', 'javascript:alert(1)', 'HTTPS:example.com', 'https:\\\\evil.example', 'https://example.com/"><script>', 'https://user:pass@example.com', 'https://localhost', 'https://1.2.3.44', `https://example.com/${'a'.repeat(300)}`, 'https://www.google.com/maps/place/x', 'https://maps.app.goo.gl/x', 'https://example.com/?utm_source=x']) assert.notEqual(errorsOf(`x-example-gym,Example Gym,Gent,,51.03169,3.75769,"${bad.replaceAll('"', '""')}"\n`), '', bad);
  assert.match(say(checkFile('be', HEADER + 'x-example-gym,Example Gym,Gent,,51.03169,3.75769,https://ехample.com\n').notes), /unusual letters/);
});
test('the line that is told is the line people see, and a forgotten quote spoils one line only', () => {
  assert.match(errorsOf(GOOD + '\n\n' + 'x-bad,,Gent,,51.13169,3.75769,\n'), /^line 5: the name is missing$/);
  assert.equal(errorsOf('x-open,"Open,Gent,,51.03169,3.75769,\n' + OTHER + 'x-quoted,"A, B",Gent,,51.13169,3.75769,\n'), 'line 2: a quote " is opened and never closed on this line');
});
test('the header, the name of the file, the country', () => {
  assert.match(say(checkFile('be', 'id;name;city\n').errors), /line 1: the cells must be separated with commas: in a spreadsheet/);
  assert.match(say(checkFile('be', 'id,nom\n').errors), /the first line must stay id,name/);
  assert.match(say(checkFile('BE', HEADER).errors), /two small letters/);
  for (const code of ['zz', 'constructor']) assert.equal(checkFile(code, HEADER).errors.length, 1);
});
test('France asks for the department, overseas included', () => {
  assert.equal(errorsOf('x-example-toulouse,Example,Toulouse,31,43.60174,1.40746,\n', 'fr'), '');
  assert.equal(errorsOf('x-example-saint-denis,Example,Saint-Denis,974,-20.89968,55.47403,\n', 'fr'), '');
  assert.match(errorsOf('x-example-toulouse,Example,Toulouse,,43.60174,1.40746,\n', 'fr'), /department/);
});
test('the same gym twice', () => {
  assert.match(errorsOf(GOOD + GOOD), /line 3: .*already on line 2/);
  assert.match(errorsOf(GOOD + 'x-other,EXAMPLE gym!,Gent,,51.03170,3.75770,\n'), /"EXAMPLE gym!" is already on line 2/);
  assert.equal(errorsOf(GOOD + 'x-other,Example Gym,Brugge,,51.20609,3.24313,\n'), '', 'two gyms of a chain with the same name');
  assert.match(say(checkFile('be', HEADER + GOOD + 'x-other,Another,Gent,,51.03170,3.75770,\n').notes), /the same gym\?/);
  const twoCountries = checkAll({ be: HEADER + GOOD.replace('51.03169,3.75769', '51.30000,4.90000'), nl: HEADER + GOOD.replace('51.03169,3.75769', '51.30010,4.90010') });
  assert.match(say(twoCountries.errors), /already in gyms\/be\.csv/);
});

test('an id stays with its gym', () => {
  const renamed = GOOD.replace('Example Gym', 'New Name');
  assert.equal(change(GOOD, renamed).errors, '');
  assert.match(change(GOOD, renamed).notes, /"Example Gym", Gent becomes "New Name"/);
  assert.match(change(GOOD, GOOD.replace('x-example-gym-gent', 'x-new-id')).errors, /put "x-example-gym-gent" back/);
  assert.match(change(GOOD, GOOD.replace('51.03169', '51.23169')).errors, /moves 22 km away/);
  assert.match(change(GOOD, GOOD.replace('Example Gym,Gent', 'Evil Gym,Liège').replace('51.03169', '51.03569')).errors, /needs a line and an id of its own/);
  const corrected = change(GOOD, GOOD.replace('Example Gym,Gent', 'Example,Gent (Gand)'));
  assert.equal(corrected.errors, '', 'name and town corrected together, at the same place');
  assert.match(corrected.notes, /a new name for the same gym/);
  assert.match(change(GOOD, GOOD.replace('51.03169', '51.03769')).notes, /moves 667 m away/, 'small steps are told too');
  assert.match(change(GOOD, GOOD.replace('example.com', 'evil.example')).notes, /the website of "Example Gym" goes from/);
  assert.match(change(GOOD + 'on2,Second Bloc,Gent,,51.03269,3.75869,\n', GOOD.replace('Example Gym', 'Second Bloc') + 'on2,Example Gym,Gent,,51.03269,3.75869,\n').errors, /each gym keeps its own id/);
  assert.match(change(GOOD, 'on3,Another Name,Gent,,51.03170,3.75770,\n').notes, /takes the place of "Example Gym"/);
  assert.equal(change(GOOD, 'x-gym,Gym,Gent,,51.03769,3.75769,\n').errors, '', 'another gym with a part of the name');
});
test('what the change does comes first, what was already there is not told again', () => {
  const twins = 'on7,Left Bloc,Gent,,51.03169,3.75769,\non8,Right Bloc,Gent,,51.03170,3.75770,\n';
  assert.match(say(checkFile('be', HEADER + twins).notes), /the same gym\?/);
  assert.equal(change(twins, twins + OTHER).notes, '');
  assert.match(change(twins + OTHER, twins).notes, /^line 1: "Other Bloc", Brugge \(on1\) is removed/);
  assert.match(change(OTHER, OTHER + twins).notes, /the same gym\?/);
});
test('a gym can close, not a whole country', () => {
  assert.equal(change(GOOD + OTHER, OTHER).errors, '');
  assert.match(change(GOOD + OTHER, OTHER).notes, /"Example Gym", Gent .* closed for good/);
  const many = Array.from({ length: 6 }, (_, i) => `on1${i},Gym ${i},Gent,,51.0${i}169,3.75769,\n`).join('');
  assert.match(change(many + OTHER, OTHER).errors, /6 gyms are removed at once/);
  assert.match(say(checkAll({}, { be: HEADER + GOOD }).errors), /the whole file is gone/);
  assert.doesNotMatch(say(checkAll({ be: 'id;name\n' }, { be: HEADER + GOOD }).notes), /closed for good/, 'a file that cannot be read is not a file of closed gyms');
});
test('the order of the lines never stops a change', () => {
  const { errors, notes, gyms, tidy } = checkFile('be', HEADER + 'x-bb,Bloc,Gent,,51.03169,3.75769,\nx-aa,Àbloc,Aalst,,50.94344,4.04169,\n');
  assert.equal(say(errors), '');
  assert.equal(say(notes), '');
  assert.equal(tidy, false);
  assert.equal(checkFile('be', textOf(gyms)).tidy, true);
});
test('proposed ids are accepted ids, whatever the name', () => {
  for (const [name, city, id] of [['Boulderhalle Süd', 'Köln', 'x-boulderhalle-sud-koln'], ['À Bloc', 'Bruxelles - Brussel', 'x-a-bloc-bruxelles-brussel'], ['Gent Boulder', 'Gent', 'x-gent-boulder'], ['Скалодром', 'Київ', '']]) assert.equal(idFor({ name, city }), id);
  const long = idFor({ name: 'A very long name for a climbing gym that never ends', city: 'Llanfairpwllgwyngyll' });
  assert.ok(ID.test(long) && long.length <= 40, long);
  // the server of the app refuses anything else
  for (const id of ['on1', 'x-gent-boulder', long]) if (id.startsWith('x-')) assert.match(id, /^x-[a-z0-9-]{2,38}$/);
});
test('names are compared without accents, distances are right', () => {
  assert.equal(plain('  L’Éléphant — Bloc! '), 'l elephant bloc');
  assert.ok(Math.abs(distance({ lat: 48.8566, lon: 2.3522 }, { lat: 43.6045, lon: 1.444 }) - 588) < 3);
});
test('every country has a box the right way round', () => {
  for (const [code, [name, south, west, north, east]] of Object.entries(COUNTRIES)) assert.ok(/^[a-z]{2}$/.test(code) && name && south < north && west < east, code);
});

test('the command, as GitHub runs it: messages on the lines, no order slipped in by a name, exit 1', () => {
  const root = mkdtempSync(join(tmpdir(), 'gyms-')), git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: root, stdio: 'ignore' });
  try {
    for (const name of ['src', 'scripts', 'package.json']) cpSync(new URL(`../${name}`, import.meta.url), join(root, name), { recursive: true });
    mkdirSync(join(root, 'gyms'));
    const write = text => writeFileSync(join(root, 'gyms/be.csv'), text), run = (...args) => spawnSync('node', ['scripts/check.mjs', ...args], { cwd: root, encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: join(root, 'summary.md') } });
    write(HEADER + GOOD + OTHER);
    git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'one');
    assert.equal(run().status, 0);
    write(HEADER + OTHER);
    const closed = run('--since', 'HEAD');
    assert.equal(closed.status, 0);
    assert.match(closed.stdout, /^::warning file=gyms\/be\.csv,line=1::"Example Gym", Gent/m);
    write(HEADER + OTHER + 'x-example-gym-gent,<Bad ::error::fake ##[add-mask]x,Gent,,51.03169,3.75769,\n');
    const bad = run('--since', 'HEAD');
    assert.equal(bad.status, 1);
    assert.match(bad.stdout, /^::error file=gyms\/be\.csv,line=3::the name holds/m);
    assert.doesNotMatch(bad.stdout, /::error::fake|##\[/);
    write(HEADER + GOOD + OTHER);
    writeFileSync(join(root, 'gyms/%0A::warning::fake.csv'), ''); writeFileSync(join(root, 'gyms/NL.csv'), HEADER); mkdirSync(join(root, 'gyms/zz.csv'));
    const names = run('--since', 'HEAD');
    assert.equal(names.status, 1);
    assert.equal(names.stderr, '');
    assert.equal(names.stdout.match(/^::error .*only files named like be\.csv/gm).length, 3);
    assert.doesNotMatch(names.stdout, /::warning::fake/);
    assert.match(readFileSync(join(root, 'summary.md'), 'utf8'), /1 to correct/);
    assert.match(run('--since', '0000000').stdout, /only the files are checked/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
