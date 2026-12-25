import { describe, expect, it } from 'vitest';
import { parseAppearance } from '../appearance';
import { checkScene } from '../checks';
import { composeFigure, ptToMm } from '../compose';
import { addPanels, panelOrder } from '../model';
import { builtInProfiles } from '../profile';
import { createFigure, defaultCrop, upgradeStyle, type Asset, type Figure } from '../types';
import { toSvg } from '../vector';

const assets: Record<string, Asset> = { a: { id: 'a', name: 'a.png', width: 1000, height: 500, blob: new Blob() } };
const base = addPanels(createFigure('Fig. 1'), ['a']);
const [id] = panelOrder(base.layout);
const points = [{ x: 100, y: 100 }, { x: 600, y: 300 }];
const figure: Figure = {
    ...base,
    panels: {
        [id]: {
            assetId: 'a', crop: defaultCrop,
            annotations: (['arrow', 'box', 'text'] as const).map(type => (
                { id: type, type, color: 'yellow' as const, meaning: '', text: 'hy', points })),
        },
    },
};
const styled = (css: string): Figure => ({ ...figure, style: { ...figure.style, css } });
const compose = (css: string, redactions = {}) =>
    composeFigure(styled(css), assets, t => t.length, { calibrations: {}, redactions })!;
const shapes = (css: string, shapeId: string) => compose(css).panels[0].shapes.filter(s => s.id === shapeId);

describe('parseAppearance', () => {
    it('reads rules, units, lists and comments, later ones winning', () => {
        const { rules, errors } = parseAppearance(`
            /* all marks */ * { halo-width: 0 }
            box, ellipse { stroke-width: 2pt; dash: 3 2 }
            box { stroke-width: 1mm }`);
        expect(errors).toEqual([]);
        expect(rules.box).toMatchObject({ 'halo-width': 0, dash: [ptToMm(3), ptToMm(2)], 'stroke-width': 1 });
        expect(rules.ellipse['stroke-width']).toBeCloseTo(ptToMm(2));
        expect(rules.arrow).toEqual({ 'halo-width': 0 });
    });
    it('reports what it does not understand and keeps the rest', () => {
        const { rules, errors } = parseAppearance('arow { opacity: 1 } box { colour: red; opacity: 7; stroke-width: 1 } junk');
        expect(rules.box).toEqual({ 'stroke-width': ptToMm(1) });
        expect(errors).toEqual([
            'Unknown selector "arow"', 'box: "colour" does not apply', 'box: "7" is not a valid opacity',
            'Text outside a rule: "junk"',
        ]);
    });
});

describe('appearance in the scene', () => {
    it('is thin with a soft halo by default', () => {
        const [box] = shapes('', 'box');
        expect(box).toMatchObject({ width: ptToMm(0.75), halo: { color: '#000000', opacity: 0.55 } });
    });
    it('changes arrows and text, and draws an open head as lines', () => {
        const arrow = shapes('arrow { head-style: open; stroke-width: 2pt; halo-width: 0 }', 'arrow');
        expect(arrow.map(s => s.kind)).toEqual(['line', 'line']);
        expect(arrow[0]).toMatchObject({ width: ptToMm(2), halo: undefined });
        expect(shapes('text { font-size: 4pt; opacity: 0.5 }', 'text')[0]).toMatchObject({ size: ptToMm(4), opacity: 0.5 });
    });
    it('never touches privacy masks', () => {
        const css = '* { opacity: 0; fill-opacity: 0; stroke-width: 0; halo-width: 0 }';
        const mask = compose(css, { a: [{ x: 0, y: 0, width: 10, height: 10 }] }).panels[0].shapes.find(s => s.id === 'mask')!;
        expect(mask).toEqual({ kind: 'polygon', id: 'mask', points: expect.any(Array), fill: '#000000', width: 0 });
    });
    it('reaches the exported file', () => {
        const scene = compose('box { dash: 2 1; opacity: 0.4 }');
        const svg = toSvg(scene, figure.style, [['data:']]);
        expect(svg).toContain(`stroke-dasharray="${ptToMm(2)} ${ptToMm(1)}"`);
        expect(svg).toContain('stroke-opacity="0.4"');
    });
    it('is covered by the text size check', () => {
        const profile = builtInProfiles[1];
        const messages = checkScene(compose('text { font-size: 4pt }'), figure, profile).map(i => i.message);
        expect(messages).toContain('Text is 4 pt (minimum 6 pt)');
    });
    it('moves projects from the old heavy default, keeping chosen widths', () => {
        expect(upgradeStyle({ lineWidthPt: 1.5 }).lineWidthPt).toBe(0.75);
        expect(upgradeStyle({ lineWidthPt: 2.75 }).lineWidthPt).toBe(2.75);
        expect(upgradeStyle({ lineWidthPt: 1.5, css: '' }).lineWidthPt).toBe(1.5);
    });
});
