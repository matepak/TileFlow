import { newId, type Asset } from '../figure/types';
import { loadImage } from '../utils/imageUtils';
import { isTiff, tiffToPng } from './tiffImport';

const readTiff = async (file: File): Promise<{ asset: Asset; pages: number } | null> => {
    try {
        const { blob, width, height, pages } = await tiffToPng(file);
        return { asset: { id: newId(), name: file.name, width, height, blob, original: file }, pages };
    } catch {
        return null;
    }
};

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
    const multiPage: string[] = [];
    const results = await Promise.all(files.map(async file => {
        if (!isTiff(file)) return readImage(file);
        const result = await readTiff(file);
        if (result && result.pages > 1) multiPage.push(file.name);
        return result?.asset ?? null;
    }));
    return {
        assets: results.filter((asset): asset is Asset => asset !== null),
        rejected: files.filter((_, i) => results[i] === null).map(file => file.name),
        multiPage,
    };
};
