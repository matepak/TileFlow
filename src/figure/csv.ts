import type { Profile } from './profile';
import type { Metadata } from './types';

export const parseCsv = (text: string): string[][] => {
    const source = text.replace(/^\ufeff/, '');
    const header = source.split('\n', 1)[0];
    const separator = header.includes('\t') ? '\t' : header.includes(';') && !header.includes(',') ? ';' : ',';
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < source.length; i++) {
        const c = source[i];
        if (quoted) {
            if (c !== '"') cell += c;
            else if (source[i + 1] === '"') { cell += '"'; i++; }
            else quoted = false;
        } else if (c === '"' && cell === '') quoted = true;
        else if (c === separator) { row.push(cell); cell = ''; }
        else if (c === '\n') { rows.push([...row, cell]); row = []; cell = ''; }
        else if (c !== '\r') cell += c;
    }
    if (cell !== '' || row.length) rows.push([...row, cell]);
    return rows;
};

const csvCell = (value: string): string => {
    // Spreadsheets run cells that start like a formula.
    const safe = /^[=+\-@]/.test(value) && Number.isNaN(Number(value)) ? `'${value}` : value;
    return /[",;\n\r\t]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const toCsv = (rows: string[][]): string => rows.map(row => row.map(csvCell).join(',')).join('\n');

export const importMetadata = (
    text: string,
    profile: Profile,
    fileNames: Record<string, string>,
    current: Metadata
): { metadata: Metadata; unmatched: string[]; ignored: string[] } => {
    const [header = [], ...rows] = parseCsv(text);
    const names = header.map(name => name.trim().toLowerCase());
    const fileColumn = names.indexOf('file');
    if (fileColumn < 0) throw new Error('The CSV needs a "file" column with image file names');

    const fields = names.map(name =>
        profile.fields.find(f => f.key.toLowerCase() === name || f.label.toLowerCase() === name));
    const ignored = header.filter((_, i) => i !== fileColumn && !fields[i] && names[i] !== 'panel');
    const metadata = { ...current };
    const unmatched: string[] = [];

    for (const row of rows) {
        const file = row[fileColumn]?.trim();
        if (!file) continue;
        const ids = Object.keys(fileNames).filter(id => fileNames[id].toLowerCase() === file.toLowerCase());
        if (ids.length === 0) unmatched.push(file);
        for (const id of ids) {
            const values = { ...metadata[id] };
            fields.forEach((field, i) => {
                const value = row[i]?.trim();
                if (field && value) values[field.key] = value;
            });
            metadata[id] = values;
        }
    }
    return { metadata, unmatched, ignored };
};
