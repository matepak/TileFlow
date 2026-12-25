import type { Scene } from '../figure/compose';
import { rasterPlan, type Raster } from '../figure/vector';
import { loadImage } from '../utils/imageUtils';

const canvasBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
    new Promise((resolve, reject) =>
        canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('The image is too large for this browser'))), 'image/png'));

const rasterise = async (image: HTMLImageElement, { source, width, height, masks }: Raster): Promise<Blob> => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not available');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, source.x, source.y, source.width, source.height, 0, 0, width, height);
    ctx.fillStyle = '#000000';
    for (const mask of masks) ctx.fillRect(mask.x, mask.y, mask.width, mask.height);
    return canvasBlob(canvas);
};

/** Per panel, the prepared images in `rasterPlan` order. */
export const rasteriseScene = async (scene: Scene, dpi: number, urls: Record<string, string>): Promise<Blob[][]> => {
    const result: Blob[][] = [];
    for (const panel of scene.panels) {
        const image = await loadImage(urls[panel.assetId]);
        const blobs: Blob[] = [];
        for (const raster of rasterPlan(panel, dpi)) blobs.push(await rasterise(image, raster));
        result.push(blobs);
    }
    return result;
};

export const toDataUrl = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
