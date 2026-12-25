import type { GalleryImage, SortingSettings } from '../types';

export const sortImages = (images: GalleryImage[], { type, direction }: SortingSettings): GalleryImage[] => {
    if (type === 'none') return images;
    const sign = direction === 'asc' ? 1 : -1;
    const compare = (a: GalleryImage, b: GalleryImage): number => {
        if (type === 'size') {
            return a.originalWidth * a.originalHeight - b.originalWidth * b.originalHeight;
        }
        const key = type === 'label' ? 'label' : 'fileName';
        return a[key].toLowerCase().localeCompare(b[key].toLowerCase());
    };
    return [...images].sort((a, b) => sign * compare(a, b));
};

export const reorderByIds = (images: GalleryImage[], ids: number[]): GalleryImage[] =>
    [...images].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
