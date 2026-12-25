import { describe, expect, it } from 'vitest';
import { buildCaption, checkFigure, renderTemplate, toHtml, toLatex, toMarkdown, toPlain } from '../caption';
import { addPanels, panelOrder } from '../model';
import { builtInProfiles } from '../profile';
import { createFigure, type Metadata } from '../types';

const profile = builtInProfiles.find(p => p.id === 'natural-history')!;
const figure = { ...addPanels(createFigure('Fig. 3'), ['a', 'b']), title: 'Collected mushroom species', note: 'Arrows mark gills.' };
const metadata: Metadata = {
    a: { localName: 'chintina', taxon: 'Pleurotus djamor', photographer: 'J. Doe' },
    b: { taxon: 'Favolus tenuiculus', photographer: 'J. Doe' },
};

describe('renderTemplate', () => {
    it('drops optional parts with empty fields and marks italics', () => {
        expect(renderTemplate('[{localName} ][(*{taxon}*)][, {voucher}]', { taxon: 'X y' })).toEqual([
            { text: '(', italic: false }, { text: 'X y', italic: true }, { text: ')', italic: false },
        ]);
    });
    it('never reads typed values as syntax', () => {
        expect(toPlain(renderTemplate('{localName}', { localName: 'a*[{taxon}]*' }))).toBe('a*[{taxon}]*');
    });
});

describe('buildCaption', () => {
    const runs = buildCaption(figure, profile, metadata);

    it('follows the letters and groups credits', () => {
        expect(toPlain(runs)).toBe(
            'Fig. 3. Collected mushroom species: A chintina (Pleurotus djamor); B (Favolus tenuiculus). '
            + 'Arrows mark gills. Photos: J. Doe (A, B).');
    });
    it('follows a changed letter style and panel order', () => {
        const [a, b] = panelOrder(figure.layout);
        const swapped = {
            ...figure,
            style: { ...figure.style, letterStyle: '(a)' as const },
            panels: { [a]: figure.panels[b], [b]: figure.panels[a] },
        };
        expect(toPlain(buildCaption(swapped, profile, metadata))).toContain('(a) (Favolus tenuiculus); (b) chintina');
    });
    it('formats italics for Word, LaTeX and Markdown, escaping text', () => {
        const special = buildCaption({ ...figure, note: '50% <of> a_b & *c*' }, profile, metadata);
        expect(toHtml(special)).toContain('<i>Pleurotus djamor</i>');
        expect(toHtml(special)).toContain('&lt;of&gt;');
        expect(toLatex(special)).toContain('\\textit{Pleurotus djamor}');
        expect(toLatex(special)).toContain('50\\% ');
        expect(toLatex(special)).toContain('a\\_b \\& *c*');
        expect(toMarkdown(special)).toContain('*Pleurotus djamor*');
        expect(toMarkdown(special)).toContain('\\*c\\*');
    });
    it('is just the name and title for an empty figure', () => {
        expect(toPlain(buildCaption({ ...createFigure('Fig. 1'), title: '' }, profile, {}))).toBe('Fig. 1.');
    });
});

describe('checkFigure', () => {
    const ethno = builtInProfiles.find(p => p.id === 'ethnobiology')!;

    it('reports missing required fields and unrecorded or refused consent by letter', () => {
        const issues = checkFigure(figure, ethno, { a: { ...metadata.a, consent: 'no' }, b: {} });
        expect(issues).toContainEqual({ kind: 'consent', message: 'A: consent refused' });
        expect(issues).toContainEqual({ kind: 'consent', message: 'B: consent not recorded' });
        expect(issues).toContainEqual({ kind: 'field', message: 'B: Taxon is missing' });
    });
    it('reports word limits', () => {
        const long = { ...figure, title: Array(16).fill('word').join(' ') };
        expect(checkFigure(long, profile, metadata).map(i => i.message)).toContain('Title has 16 words (limit 15)');
    });
});
