// npm run check: every file of gyms/, and what changed since the version online (or since --since <commit>).
// npm run fix: puts the lines in order, then checks. --all tells every note, also about the lines that did not change.
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { checkAll, checkFile } from '../src/check.js';
import { listFolder, writeCountry } from '../src/gyms.js';

const { values: { since, fix, all } } = parseArgs({ options: { since: { type: 'string' }, fix: { type: 'boolean' }, all: { type: 'boolean' } } });
const { codes, others } = listFolder(), read = code => readFileSync(new URL(`../gyms/${code}.csv`, import.meta.url), 'utf8');
if (fix) for (const code of codes) { const { errors, gyms } = checkFile(code, read(code)); if (!errors.length) writeCountry(code, gyms); }

const git = (...args) => execFileSync('git', args, { cwd: new URL('..', import.meta.url), encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] });
const known = ref => { try { return git('rev-parse', '--verify', '--quiet', '--end-of-options', `${ref}^{commit}`).trim(); } catch { return ''; } };
const base = all ? '' : since ? known(since) : known('origin/main') || known('HEAD');
if (since && !base) console.log('The version to compare with is not here: only the files are checked, not what changed.');
const before = base && Object.fromEntries(git('ls-tree', '--name-only', base, 'gyms/').split('\n').filter(f => /^gyms\/[a-z]{2}\.csv$/.test(f)).map(f => [f.slice(5, -4), git('show', `${base}:${f}`)]));

const { errors, notes, count, untidy } = checkAll(Object.fromEntries(codes.map(code => [code, read(code)])), before || undefined);
for (const name of others) errors.push({ file: `gyms/${name}`, line: 1, text: 'only files named like be.csv go in this folder, in small letters' });

// one line per message, whatever a cell or a file name holds: GitHub reads some lines of this output as orders
const oneLine = text => text.replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, ' ').replaceAll('##[', '# [').replaceAll('::', ': :');
const show = (kind, { file, line, text }) => {
  const where = oneLine(file), what = oneLine(text), escape = t => t.replace(/%/g, '%25'), property = t => escape(t).replace(/:/g, '%3A').replace(/,/g, '%2C');
  if (process.env.GITHUB_ACTIONS) console.log(`::${kind === 'to correct' ? 'error' : 'warning'} file=${property(where)},line=${line}::${escape(what)}`);
  return `${kind}: ${where}, line ${line}: ${what}`;
};
const lines = [...errors.map(e => show('to correct', e)), ...notes.map(n => show('note', n))];
const total = errors.length ? `${errors.length} to correct.` : `${count} gyms in ${codes.length} countries, nothing to correct${notes.length ? `, ${notes.length} to look at` : ''}.`;
console.log([...lines, total].join('\n'));
if (untidy.length && !process.env.GITHUB_ACTIONS) console.log(`Not in order: ${untidy.join(', ')}. "npm run fix" does it.`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `**${total}**\n\n${lines.map(l => `    ${l}`).join('\n')}\n`);
process.exitCode = errors.length ? 1 : 0;
