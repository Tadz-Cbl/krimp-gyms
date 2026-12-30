// Reads and writes the files of gyms/. The line of every row is kept, blank lines included: a message must point at the line people see.

/** [{ line, cells }], cells trimmed. Blank lines are left out. A quote that is never closed gives { line, open: true }. */
export function readRows(text) {
  const rows = [], source = text.replace(/^\uFEFF/, '');
  let cells = [], cell = '', quoted = false, line = 1, start = 1;
  const endRow = () => { cells.push(cell); if (cells.some(c => c.trim())) rows.push({ line: start, cells: cells.map(c => c.trim()) }); cells = []; cell = ''; };
  for (let i = 0; i < source.length; i++) {
    const c = source[i], newline = c === '\n' || (c === '\r' && source[i + 1] !== '\n');
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; }
    else if (c === ',') { cells.push(cell); cell = ''; }
    else if (newline) endRow();
    else if (c !== '\r') cell += c;
    if (newline) { line++; if (!quoted) start = line; }
  }
  if (quoted) return [...rows, { line: start, open: true, cells: [] }];
  endRow();
  return rows;
}

/** A cell is quoted only when it has to be. */
export const writeCsv = (columns, rows) => [columns, ...rows.map(row => columns.map(name => String(row[name] ?? '')))]
  .map(cells => cells.map(cell => (/[",\n\r]|^\s|\s$/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell)).join(',')).join('\n') + '\n';
