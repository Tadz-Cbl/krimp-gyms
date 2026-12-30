// npm run check: every file of gyms/, and what changed since the version online (or since --since <commit>).
// npm run fix: puts the lines in order, then checks.
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { checkAll, checkFile } from '../src/check.js';
import { writeCountry } from '../src/gyms.js';

const { values: { since, fix } } = parseArgs({ options: { since: { type: 'string' }, fix: { type: 'boolean' } } });
const folder = new URL('../gyms/', import.meta.url), read = name => readFileSync(new URL(name, folder), 'utf8');
const names = readdirSync(folder).filter(name => name !== 'LICENSE.md' && !name.startsWith('.')), codes = names.filter(name => name.endsWith('.csv')).map(name => name.slice(0, -4));
if (fix) for (const code of codes) { const { errors, gyms } = checkFile(code, read(`${code}.csv`)); if (!errors.length) writeCountry(code, gyms); }

const git = (...args) => execFileSync('git', args, { cwd: new URL('..', import.meta.url), encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] });
const known = ref => { try { return git('rev-parse', '--verify', '--quiet', `${ref}^{commit}`).trim(); } catch { return ''; } };
const base = since ? known(since) : known('origin/main') || known('HEAD');
if (since && !base) console.log(`The version ${since} is not here: only the files are checked, not what changed.`);
const before = base && Object.fromEntries(git('ls-tree', '--name-only', base, 'gyms/').split('\n').filter(f => f.endsWith('.csv')).map(f => [f.slice(5, -4), git('show', `${base}:${f}`)]));

const { errors, notes, count } = checkAll(Object.fromEntries(codes.map(code => [code, read(`${code}.csv`)])), before || undefined);
for (const name of names.filter(n => !n.endsWith('.csv'))) errors.push({ file: `gyms/${name}`, line: 1, text: 'only files like be.csv go in this folder' });

// one line per message, whatever a cell holds: GitHub reads some lines of this output as orders
const oneLine = text => text.replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, ' ');
const show = (kind, { file, line, text }) => {
  const where = oneLine(file), what = oneLine(text), escape = t => t.replace(/%/g, '%25'), property = t => escape(t).replace(/:/g, '%3A').replace(/,/g, '%2C');
  if (process.env.GITHUB_ACTIONS) console.log(`::${kind === 'to correct' ? 'error' : 'warning'} file=${property(where)},line=${line}::${escape(what)}`);
  return `${kind}: ${where}, line ${line}: ${what}`;
};
const lines = [...errors.map(e => show('to correct', e)), ...notes.map(n => show('note', n))];
const total = errors.length ? `${errors.length} to correct.` : `${count} gyms in ${codes.length} countries, nothing to correct${notes.length ? `, ${notes.length} to look at` : ''}.`;
console.log([...lines, total].join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `**${total}**\n\n${lines.map(l => `    ${l}`).join('\n')}\n`);
process.exitCode = errors.length ? 1 : 0;
