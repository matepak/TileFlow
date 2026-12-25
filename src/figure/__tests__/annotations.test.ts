import { describe, expect, it } from 'vitest';
import { convert, freeCorner, niceLength, scaleBarDefault, type Annotation } from '../annotations';
import { buildCaption, checkFigure, toPlain } from '../caption';
import { composeFigure } from '../compose';
import { addPanels, panelOrder } from '../model';
import { builtInProfiles } from '../profile';
import { createFigure, defaultCrop, type Asset, type Figure } from '../types';

const assets: Record<string, Asset> = { a: { id: 'a', name: 'a.png', width: 1000, height: 500, blob: new Blob() } };
const measure = (text: string, size: number) => text.length * size * 0.6;
const general = builtInProfiles[0];
const arrow: Annotation = { id: '1', type: 'arrow', color: 'yellow', meaning: 'gills', points: [{ x: 100, y: 100 }, { x: 500, y: 250 }] };

const base = addPanels(createFigure('Fig. 1'), ['a']);
const [id] = panelOrder(base.layout);
const withPanel = (patch: Partial<Figure['panels'][string]>): Figure => ({
    ...base, style: { ...base.style, widthMm: 100 }, panels: { [id]: { assetId: 'a', crop: defaultCrop, ...patch } },
});
const extras = { calibrations: { a: { unitPerPx: 0.01, unit: 'mm' as const } }, redactions: { a: [{ x: 0, y: 0, width: 100, height: 50 }] } };
const shapes = (figure: Figure) => composeFigure(figure, assets, measure, extras)!.panels[0].shapes;

describe('units and scale bars', () => {
    it('converts between units and rounds to 1, 2 or 5', () => {
        expect(convert(2, 'mm', 'µm')).toBe(2000);
        expect([niceLength(0.23), niceLength(3.9), niceLength(7), niceLength(1300)]).toEqual([0.2, 2, 5, 1000]);
    });
    it('suggests about a fifth of the visible width in a readable unit', () => {
        expect(scaleBarDefault(1000, { unitPerPx: 0.01, unit: 'mm' })).toEqual({ length: 2, unit: 'mm' });
        expect(scaleBarDefault(1000, { unitPerPx: 0.0005, unit: 'mm' })).toEqual({ length: 100, unit: 'µm' });
    });
});

describe('panel shapes', () => {
    it('maps image pixels to millimetres, following the crop', () => {
        const line = shapes(withPanel({ annotations: [arrow] })).find(s => s.kind === 'line' && s.id === '1');
        expect(line).toMatchObject({ points: [{ x: 10, y: 10 }, expect.anything()] });
        const zoomed = shapes(withPanel({ annotations: [arrow], crop: { aspect: null, zoom: 2, x: 0, y: 0 } }));
        expect(zoomed.find(s => s.kind === 'line' && s.id === '1')).toMatchObject({ points: [{ x: 20, y: 20 }, expect.anything()] });
    });
    it('draws a calibrated scale bar at its true length', () => {
        const bar = shapes(withPanel({ scaleBar: { length: 2, unit: 'mm', corner: 'bottom-right' } }))
            .find(s => s.kind === 'line' && s.id === 'scale-bar') as { points: { x: number }[] };
        expect(bar.points[1].x - bar.points[0].x).toBeCloseTo(20); // 200 of 1000 px in a 100 mm panel
    });
    it('masks the image, also inside an inset', () => {
        const all = shapes(withPanel({ inset: { region: { x: 0, y: 0, width: 200, height: 100 }, corner: 'bottom-right', size: 0.4 } }));
        const masks = all.filter(s => s.kind === 'polygon' && s.id === 'mask');
        expect(masks).toHaveLength(2);
        const inset = all.findIndex(s => s.kind === 'image');
        expect(all[inset]).toMatchObject({ rect: { x: 60, y: 30, width: 40, height: 20 } });
        expect(all.indexOf(masks[1])).toBeGreaterThan(inset);
    });
});

describe('caption and warnings', () => {
    const figure = withPanel({
        annotations: [arrow, { id: '2', type: 'text', color: 'white', meaning: 'hymenium', text: 'hy', points: [{ x: 1, y: 1 }] }],
        scaleBar: { length: 2, unit: 'mm', corner: 'bottom-right' },
    });
    const text = (f: Figure) => toPlain(buildCaption(f, general, {}, undefined, { ...extras, assets }));

    it('explains marks, scale bars and masks', () => {
        expect(text(figure)).toBe('Fig. 1. Yellow arrows, gills (A); hy, hymenium (A). Scale bars: 2 mm (A). Parts of A are masked for privacy.');
    });
    it('leaves out and reports marks hidden by the crop, and reports unexplained ones', () => {
        const hidden = withPanel({
            annotations: [{ ...arrow, points: [{ x: 10, y: 10 }, { x: 20, y: 20 }] }, { ...arrow, id: '3', meaning: '' }],
            crop: { aspect: null, zoom: 2, x: 1, y: 1 },
        });
        expect(text(hidden)).not.toContain('gills');
        const messages = checkFigure(hidden, general, {}, undefined, { ...extras, assets }).map(issue => issue.message);
        expect(messages).toContain('A: arrow is hidden by the crop');
        expect(messages).toContain('A: arrow has no explanation');
    });
});

describe('free corner', () => {
    it('keeps a new scale bar and inset away from the letter and each other', () => {
        expect(freeCorner(['top-left'])).toBe('bottom-right');
        expect(freeCorner(['top-left', 'bottom-right'])).toBe('bottom-left');
        expect(freeCorner(['bottom-right', undefined, 'bottom-left', 'top-right'])).toBe('top-left');
    });
});
