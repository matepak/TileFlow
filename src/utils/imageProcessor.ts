import type { GalleryImage } from '../types';
import { loadImage } from './imageUtils';

let nextId = 1;

const readImage = async (file: File): Promise<GalleryImage | null> => {
    if (!file.type.startsWith('image/')) return null;
    const id = nextId++;
    const src = URL.createObjectURL(file);
    try {
        const { width, height } = await loadImage(src);
        return {
            id,
            src,
            fileName: file.name,
            label: file.name.replace(/\.[^/.]+$/, ''),
            originalWidth: width,
            originalHeight: height,
            aspectRatio: width / height,
        };
    } catch {
        URL.revokeObjectURL(src);
        return null;
    }
};

export const readImages = async (files: File[]) => {
    const results = await Promise.all(files.map(readImage));
    return {
        images: results.filter((image): image is GalleryImage => image !== null),
        rejected: files.filter((_, i) => results[i] === null).map(file => file.name),
    };
};
