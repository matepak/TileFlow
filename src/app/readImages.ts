import { newId, type Asset } from '../figure/types';
import { loadImage } from '../utils/imageUtils';

const readImage = async (file: File): Promise<Asset | null> => {
    const url = URL.createObjectURL(file);
    try {
        const { width, height } = await loadImage(url);
        return width > 0 && height > 0 ? { id: newId(), name: file.name, width, height, blob: file } : null;
    } catch {
        return null;
    } finally {
        URL.revokeObjectURL(url);
    }
};

export const readImages = async (files: File[]) => {
    const results = await Promise.all(files.map(readImage));
    return {
        assets: results.filter((asset): asset is Asset => asset !== null),
        rejected: files.filter((_, i) => results[i] === null).map(file => file.name),
    };
};
