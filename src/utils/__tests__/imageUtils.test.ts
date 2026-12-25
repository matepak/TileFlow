import { describe, expect, it } from 'vitest';
import { exportScale, hexToRgba, setPngDpi } from '../imageUtils';

describe('hexToRgba', () => {
    it('converts hex with opacity', () => expect(hexToRgba('#1A2b3C', 0.8)).toBe('rgba(26, 43, 60, 0.8)'));
});

describe('exportScale', () => {
    it('makes the output width depend on mm and dpi, not on the window', () => {
        for (const layoutWidth of [600, 1001]) {
            expect(Math.round(layoutWidth * exportScale(layoutWidth, 170, 300))).toBe(2008);
        }
    });
});

describe('setPngDpi', () => {
    // signature + IHDR (13 bytes) + IEND
    const png = Uint8Array.from([
        137, 80, 78, 71, 13, 10, 26, 10,
        0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137,
        0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
    ]);
    const ascii = (b: Uint8Array) => String.fromCharCode(...b);

    it('inserts a pHYs chunk in pixels per metre right after IHDR', () => {
        const out = setPngDpi(png, 300);
        const view = new DataView(out.buffer);
        expect(out.length).toBe(png.length + 21);
        expect(ascii(out.slice(37, 41))).toBe('pHYs');
        expect([view.getUint32(41), view.getUint32(45), out[49]]).toEqual([11811, 11811, 1]);
        expect(view.getUint32(50)).toBe(0x78a53f76); // CRC of this chunk at 300 dpi
    });

    it('replaces an existing pHYs chunk', () => {
        expect(setPngDpi(setPngDpi(png, 72), 300)).toEqual(setPngDpi(png, 300));
    });
});
