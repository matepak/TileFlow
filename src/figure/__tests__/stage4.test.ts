import UTIF from 'utif2';
import { describe, expect, it } from 'vitest';
import { checkScene } from '../checks';
import { composeFigure } from '../compose';
import { addPanels, panelOrder } from '../model';
import { builtInProfiles, parseProfile } from '../profile';
import { encodeTiff } from '../tiff';
import { createFigure, defaultCrop, type Asset, type Figure } from '../types';
import { rasterPlan, toSvg } from '../vector';

const assets: Record<string, Asset> = { a: { id: 'a', name: 'a.png', width: 1000, height: 500, blob: new Blob() } };
const measure = (text: string, size: number) => text.length * size * 0.6;
const base = addPanels(createFigure('Fig. 1'), ['a']);
const [id] = panelOrder(base.layout);
const figure: Figure = {
    ...base,
    style: { ...base.style, widthMm: 100 },
    panels: {
        [id]: {
            assetId: 'a', crop: defaultCrop,
            annotations: [{ id: 't', type: 'text', color: 'white', meaning: 'x', text: '<a&b>', points: [{ x: 5, y: 5 }] }],
            inset: { region: { x: 0, y: 0, width: 100, height: 50 }, corner: 'bottom-right', size: 0.4 },
        },
    },
};
const extras = { calibrations: {}, redactions: { a: [{ x: 0, y: 0, width: 50, height: 25 }] } };
const scene = composeFigure(figure, assets, measure, extras)!;

describe('checkScene', () => {
    const messages = (profileId: string, f = figure) => {
        const profile = builtInProfiles.find(p => p.id === profileId)!;
        return checkScene(composeFigure(f, assets, measure, extras)!, f, profile).map(i => i.message);
    };

    it('reports low resolution of panels and insets at print size', () => {
        expect(messages('natural-history')).toContain('A: 254 DPI at print size (minimum 300)');
        expect(messages('natural-history')).toContainEqual(expect.stringMatching(/^A inset: 6[34] DPI at print size/));
    });
    it('reports missing scale, height, small letters and another width', () => {
        const tall = { ...figure, style: { ...figure.style, widthMm: 500, letterSizePt: 5 } };
        const found = messages('natural-history', tall);
        expect(found).toContain('A: no scale bar');
        expect(found).toContain('Height is 250 mm (limit 242 mm)');
        expect(found).toContain('Text is 5 pt (minimum 6 pt)');
        expect(found).toContain('Width is 500 mm; the profile expects 167 mm');
    });
    it('gives older copies of built-in profiles the new limits', () => {
        const stored = JSON.parse(JSON.stringify(builtInProfiles[1]));
        stored.limits = { titleWords: 15, legendWords: 300 };
        expect(parseProfile(stored).limits).toEqual(builtInProfiles[1].limits);
    });
});

describe('encodeTiff', () => {
    it('round-trips noisy and flat images with the resolution written in', () => {
        for (const noisy of [true, false]) {
            const width = 317, height = 211;
            const rgba = new Uint8ClampedArray(width * height * 4);
            let seed = 7;
            for (let i = 0; i < rgba.length; i++) {
                seed = (seed * 48271) % 2147483647;
                rgba[i] = i % 4 === 3 ? 255 : noisy ? seed % 256 : 90;
            }
            const file = encodeTiff(rgba, width, height, 300);
            const [ifd] = UTIF.decode(file.buffer);
            UTIF.decodeImage(file.buffer, ifd);
            expect([ifd.width, ifd.height]).toEqual([width, height]);
            expect(Buffer.from(UTIF.toRGBA8(ifd)).equals(Buffer.from(rgba.buffer))).toBe(true);
            expect([ifd.t259, ifd.t282, ifd.t296]).toEqual([[5], [[300, 1]], [2]]);
        }
    });
});

describe('vector export', () => {
    it('plans one raster per image, capped at the print resolution, with its masks', () => {
        const [main, inset] = rasterPlan(scene.panels[0], 300);
        expect([main.width, main.height]).toEqual([1000, 500]); // not upsampled
        expect(main.masks).toHaveLength(1);
        expect([inset.width, inset.height]).toEqual([100, 50]);
        expect(inset.masks[0]).toMatchObject({ x: 0, y: 0 });
        expect(inset.masks[0].width).toBeGreaterThanOrEqual(50);
        expect(rasterPlan(scene.panels[0], 72)[0].width).toBe(283);
    });
    it('writes millimetre SVG with only the prepared rasters and escaped text', () => {
        const svg = toSvg(scene, figure.style, scene.panels.map(() => ['data:image/png;base64,MAIN', 'data:image/png;base64,INSET']));
        const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
        expect(doc.querySelector('parsererror')).toBeNull();
        expect(doc.documentElement.getAttribute('width')).toBe('100mm');
        expect([...doc.querySelectorAll('image')].map(i => i.getAttribute('href'))).toEqual(
            ['data:image/png;base64,MAIN', 'data:image/png;base64,INSET']);
        expect(svg).toContain('&lt;a&amp;b&gt;');
    });
});
