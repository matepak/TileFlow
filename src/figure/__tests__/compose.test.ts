import { describe, expect, it } from 'vitest';
import { composeFigure, cropRect, effectiveDpi, hitTest, letterFor } from '../compose';
import { addPanels } from '../model';
import { createFigure, defaultCrop, type Asset, type Figure } from '../types';

const asset = (id: string, width = 400, height = 200): Asset => ({ id, name: `${id}.png`, width, height, blob: new Blob() });
const assets = { a: asset('a'), b: asset('b') };
const measure = (text: string, size: number) => text.length * size * 0.6;

describe('cropRect', () => {
    it('takes the whole image by default', () => {
        expect(cropRect(assets.a, defaultCrop)).toEqual({ x: 0, y: 0, width: 400, height: 200 });
    });
    it('fits the aspect, then zooms and positions inside the image', () => {
        expect(cropRect(assets.a, { aspect: 1, zoom: 1, x: 0.5, y: 0.5 })).toEqual({ x: 100, y: 0, width: 200, height: 200 });
        expect(cropRect(assets.a, { aspect: 1, zoom: 2, x: 1, y: 0 })).toEqual({ x: 300, y: 0, width: 100, height: 100 });
    });
});

describe('letters', () => {
    it('formats each style and continues past Z', () => {
        expect([letterFor(0, 'A'), letterFor(1, 'A)'), letterFor(2, '(a)'), letterFor(3, 'a'), letterFor(0, 'none')])
            .toEqual(['A', 'B)', '(c)', 'd', '']);
        expect(letterFor(26, 'A')).toBe('AA');
    });
});

describe('composeFigure', () => {
    const figure = addPanels(createFigure('Fig. 1'), ['a', 'b']);

    it('produces a scene at the figure width with letters in reading order', () => {
        const scene = composeFigure(figure, assets, measure)!;
        expect(scene.width).toBe(figure.style.widthMm);
        expect(scene.panels.map(panel => panel.letter?.text)).toEqual(['A', 'B']);
        expect(scene.panels[0].letter!.fontSize).toBeCloseTo((10 * 25.4) / 72);
    });

    it('keeps letter boxes inside their panel in every corner', () => {
        const scene = composeFigure({ ...figure, style: { ...figure.style, letterPosition: 'bottom-right' } }, assets, measure)!;
        const { rect, letter } = scene.panels[1];
        expect(letter!.box.x + letter!.box.width).toBeCloseTo(rect.x + rect.width);
        expect(letter!.box.y + letter!.box.height).toBeCloseTo(rect.y + rect.height);
    });

    it('finds the panel and drop zone under a point', () => {
        const scene = composeFigure(figure, assets, measure)!;
        const { id, rect } = scene.panels[1];
        expect(hitTest(scene, rect.x + rect.width / 2, rect.y + rect.height / 2)).toEqual({ id, zone: 'center' });
        expect(hitTest(scene, rect.x + 1, rect.y + rect.height / 2)).toEqual({ id, zone: 'left' });
        expect(hitTest(scene, -5, -5)).toBeNull();
    });

    it('reports the resolution of the source at print size', () => {
        expect(effectiveDpi({ x: 0, y: 0, width: 1000, height: 10 }, 84.67)).toBe(300);
    });
});

describe('letter order', () => {
    // Two columns: tall-over-square on the left, square-over-short on the right.
    const images = { tall: asset('tall', 100, 150), square: asset('square', 100, 100), short: asset('short', 100, 50) };
    const columns: Figure = {
        ...createFigure('Fig. 1'),
        layout: { type: 'row', children: [
            { type: 'column', children: [{ type: 'panel', id: 'l1' }, { type: 'panel', id: 'l2' }] },
            { type: 'column', children: [{ type: 'panel', id: 'r1' }, { type: 'panel', id: 'r2' }] },
        ] },
        panels: Object.fromEntries(Object.entries({ l1: 'square', l2: 'tall', r1: 'tall', r2: 'square' })
            .map(([id, assetId]) => [id, { assetId, crop: defaultCrop }])),
    };
    const letters = (letterOrder: 'blocks' | 'rows') =>
        composeFigure({ ...columns, style: { ...columns.style, letterOrder } }, images, measure)!
            .panels.map(panel => `${panel.letter!.text}=${panel.id}`);

    it('goes column by column by default', () => {
        expect(letters('blocks')).toEqual(['A=l1', 'B=l2', 'C=r1', 'D=r2']);
    });
    it('goes across the rows when asked', () => {
        expect(letters('rows')).toEqual(['A=l1', 'B=r1', 'C=l2', 'D=r2']);
    });
});
