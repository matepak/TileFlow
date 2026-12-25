import type { GalleryImage } from '../../types';

export const makeImage = (id: number, w: number, h: number, label = `img${id}`): GalleryImage => ({
    id, fileName: `${label}.png`, label, src: `blob:${id}`, originalWidth: w, originalHeight: h, aspectRatio: w / h,
});
