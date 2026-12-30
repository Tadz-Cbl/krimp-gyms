// Reads and writes the files of gyms/. The line of every row is kept, blank lines included: a message must point at the line people see.

/**
 * [{ line, cells }], cells trimmed. Blank lines are left out. A row whose quotes are wrong has { line, quote: 'what is wrong' }.
 * A cell never goes over the end of its line: a forgotten quote spoils one gym, not the rest of the file.
 */
export function readRows(text) {
  const rows = [];
  text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).forEach((source, n) => {
    if (!source.trim()) return;
    const cells = []; let cell = '', state = 'start', quote = '';
    for (let i = 0; i < source.length; i++) {
      const c = source[i];
      if (state === 'quoted') { if (c !== '"') cell += c; else if (source[i + 1] === '"') { cell += '"'; i++; } else state = 'closed'; }
      else if (c === ',') { cells.push(cell.trim()); cell = ''; state = 'start'; }
      else if (state === 'start' && c === '"') { state = 'quoted'; cell = ''; }
      else if (state === 'closed') { if (c.trim()) quote = 'inside'; }
      else { cell += c; if (c.trim()) state = 'plain'; }
    }
    if (state === 'quoted') quote = 'open';
    cells.push(cell.trim());
    if (cells.some(Boolean) || quote) rows.push({ line: n + 1, cells, ...(quote && { quote }) });
  });
  return rows;
}

/** A cell is quoted only when it has to be. */
export const writeCsv = (columns, rows) => [columns, ...rows.map(row => columns.map(name => String(row[name] ?? '')))]
  .map(cells => cells.map(cell => (/[",]|^\s|\s$/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell)).join(',')).join('\n') + '\n';
