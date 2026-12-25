import { describe, expect, it } from 'vitest';
import { reorderByIds, sortImages } from '../sortUtils';
import { makeImage } from './fixtures';

const images = [makeImage(1, 30, 30, 'b'), makeImage(2, 10, 10, 'C'), makeImage(3, 20, 20, 'a')];
const ids = (list: { id: number }[]) => list.map(i => i.id);

describe('sortImages', () => {
    it('sorts by label case-insensitively without mutating the input', () => {
        expect(ids(sortImages(images, { type: 'label', direction: 'asc' }))).toEqual([3, 1, 2]);
        expect(ids(images)).toEqual([1, 2, 3]);
    });
    it('sorts by pixel area descending', () => {
        expect(ids(sortImages(images, { type: 'size', direction: 'desc' }))).toEqual([1, 3, 2]);
    });
    it('keeps order for "none"', () => {
        expect(ids(sortImages(images, { type: 'none', direction: 'asc' }))).toEqual([1, 2, 3]);
    });
    it('reorders by the ids reported after a drag', () => {
        expect(ids(reorderByIds(images, [3, 2, 1]))).toEqual([3, 2, 1]);
    });
});
