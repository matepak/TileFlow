import { describe, expect, it } from 'vitest';
import { encodeTiff } from '../../figure/tiff';
import { decodeTiff, isTiff } from '../tiffImport';

describe('TIFF import', () => {
    it('reads pixels and size', () => {
        const rgba = Uint8ClampedArray.from([255, 0, 0, 255, 0, 255, 0, 255]);
        const decoded = decodeTiff(encodeTiff(rgba, 2, 1, 300).buffer);
        expect(decoded).toMatchObject({ width: 2, height: 1, pages: 1 });
        expect([...decoded.rgba]).toEqual([...rgba]);
    });
    it('rejects other content and recognises the extension', () => {
        expect(() => decodeTiff(new TextEncoder().encode('not a tiff').buffer as ArrayBuffer)).toThrow();
        expect(isTiff(new File([], 'slide.TIF'))).toBe(true);
    });
});
