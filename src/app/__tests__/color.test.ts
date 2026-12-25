import { describe, expect, it } from 'vitest';
import { hexToHsv, hsvToHex, popoverPosition } from '../color';

describe('colour conversion', () => {
    it('round-trips hex through hue, saturation and value', () => {
        for (const hex of ['#000000', '#ffffff', '#808080', '#ff0000', '#d55e00', '#56b4e9', '#009e73', '#f0e442']) {
            expect(hsvToHex(hexToHsv(hex))).toBe(hex);
        }
        expect(hexToHsv('#00ff00')).toEqual({ h: 120, s: 1, v: 1 });
    });
});

describe('popoverPosition', () => {
    const size = { width: 240, height: 340 };
    const window = { width: 1920, height: 1050 };
    it('stays inside the window for a swatch at the right and bottom edge', () => {
        const place = popoverPosition({ left: 1870, right: 1910, top: 790, bottom: 816 }, size, window);
        expect(place.left + size.width).toBeLessThanOrEqual(window.width - 8);
        expect(place.top + size.height).toBeLessThanOrEqual(790); // above the swatch
    });
    it('opens below when there is room, and never leaves a small window', () => {
        expect(popoverPosition({ left: 500, right: 540, top: 100, bottom: 126 }, size, window)).toEqual({ left: 300, top: 132 });
        expect(popoverPosition({ left: 0, right: 40, top: 100, bottom: 126 }, size, { width: 260, height: 300 }))
            .toEqual({ left: 8, top: 8 });
    });
});
