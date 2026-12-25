import { describe, expect, it } from 'vitest';
import { computeRowLayout } from '../layoutCalculator';
import { defaultLayoutSettings } from '../../constants/defaultSettings';
import { makeImage } from './fixtures';

const settings = { ...defaultLayoutSettings, rowHeight: 100, imageSpacing: 10, preventUpscaling: false };

describe('computeRowLayout', () => {
    it('justifies a full row to the container width and positions items', () => {
        const images = [makeImage(1, 1000, 1000), makeImage(2, 1000, 1000), makeImage(3, 1000, 1000)];
        const { items, width, height } = computeRowLayout(images, 210, settings);
        expect(items.map(i => [i.x, i.y, i.width, i.height])).toEqual([
            [0, 0, 100, 100], [110, 0, 100, 100], [0, 110, 100, 100],
        ]);
        expect([width, height]).toEqual([210, 210]);
    });

    it('honours a fixed number of images per row', () => {
        const images = [1, 2, 3, 4].map(id => makeImage(id, 1000, 1000));
        const { items } = computeRowLayout(images, 310, { ...settings, forceImagesPerRow: { enabled: true, count: 3 } });
        expect(items.map(i => i.width)).toEqual([expect.closeTo(96.667, 2), expect.closeTo(96.667, 2), expect.closeTo(96.667, 2), 310]);
    });

    it('never enlarges a small image when upscaling is prevented', () => {
        const { items } = computeRowLayout([makeImage(1, 50, 40)], 500, { ...settings, lastRowBehavior: 'fill', preventUpscaling: true });
        expect([items[0].width, items[0].height]).toEqual([50, 40]);
    });

    it('returns an empty scene without images or width', () => {
        expect(computeRowLayout([], 500, settings).items).toEqual([]);
        expect(computeRowLayout([makeImage(1, 10, 10)], 0, settings).items).toEqual([]);
    });
});
