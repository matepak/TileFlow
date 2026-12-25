import { describe, expect, it } from 'vitest';
import { importMetadata, parseCsv, toCsv } from '../csv';
import { builtInProfiles, parseProfile } from '../profile';
import { createProject, upgradeProject } from '../types';

const general = builtInProfiles[0];

describe('parseProfile', () => {
    it('round-trips every built-in', () => {
        for (const profile of builtInProfiles) expect(parseProfile(JSON.parse(JSON.stringify(profile)))).toEqual(profile);
    });
    it('rejects damaged profiles', () => {
        for (const bad of [
            null, {}, { ...general, fields: 'x' },
            { ...general, fields: [general.fields[0], general.fields[0]] },
            { ...general, fields: [{ key: '__proto__', label: 'x', kind: 'text', required: false }] },
            { ...general, style: { ...general.style, letterStyle: 'Z' } },
            { ...general, style: { ...general.style, widthMm: -1 } },
        ]) expect(() => parseProfile(bad)).toThrow(/profile/);
    });
});

describe('upgradeProject', () => {
    it('gives a stage 1 project a profile, metadata and empty texts', () => {
        const { profile, metadata, ...rest } = createProject();
        const old = { ...rest, figures: rest.figures.map(({ title, note, ...figure }) => figure) };
        const upgraded = upgradeProject(old as never);
        expect(upgraded.profile).toEqual(general);
        expect(upgraded.metadata).toEqual({});
        expect(upgraded.figures[0]).toMatchObject({ title: '', note: '' });
    });
});

describe('csv', () => {
    it('reads quoted cells, both separators and a byte order mark', () => {
        expect(parseCsv('\ufefffile,note\r\na.png,"x, ""y""\nz"\r\n')).toEqual([['file', 'note'], ['a.png', 'x, "y"\nz']]);
        expect(parseCsv('file;note\na.png;1,5')).toEqual([['file', 'note'], ['a.png', '1,5']]);
    });
    it('neutralises spreadsheet formulas on the way out', () => {
        expect(toCsv([['=1+1', 'a,b']])).toBe("'=1+1,\"a,b\"");
    });
    it('matches rows by file name and columns by key or label', () => {
        const names = { one: 'a.png', two: 'b.png' };
        const result = importMetadata('File,Photographer,description,other\na.png,J. Doe,cap,zz\nmissing.png,X,,', general, names,
            { one: { licence: 'CC BY' } });
        expect(result.metadata.one).toEqual({ licence: 'CC BY', photographer: 'J. Doe', description: 'cap' });
        expect(result.unmatched).toEqual(['missing.png']);
        expect(result.ignored).toEqual(['other']);
        expect(() => importMetadata('name,x\n', general, names, {})).toThrow(/file/);
    });
});
