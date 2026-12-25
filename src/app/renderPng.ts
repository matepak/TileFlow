import { FONT_FAMILY, type Scene } from '../figure/compose';
import type { FigureStyle } from '../figure/types';
import { drawShape } from './drawShape';
import { exportScale, loadImage, setPngDpi } from '../utils/imageUtils';

export const renderCanvas = async (
    scene: Scene,
    style: FigureStyle,
    urls: Record<string, string>
): Promise<HTMLCanvasElement> => {
    const scale = exportScale(scene.width, style.widthMm, style.dpi);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(scene.width * scale);
    canvas.height = Math.round(scene.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not available');

    ctx.scale(scale, scale);
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = style.background;
    ctx.fillRect(0, 0, scene.width, scene.height);

    for (const { assetId, rect, source, letter, shapes } of scene.panels) {
        const image = await loadImage(urls[assetId]);
        ctx.drawImage(image, source.x, source.y, source.width, source.height, rect.x, rect.y, rect.width, rect.height);
        ctx.save();
        ctx.beginPath();
        ctx.rect(rect.x, rect.y, rect.width, rect.height);
        ctx.clip();
        for (const shape of shapes) drawShape(ctx, shape, image, scale);
        ctx.restore();
        if (!letter) continue;
        const { box, text, fontSize } = letter;
        ctx.fillStyle = style.letterBackground;
        ctx.fillRect(box.x, box.y, box.width, box.height);
        // Text is drawn in device pixels: browsers round or clamp font sizes of a few units.
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.font = `bold ${fontSize * scale}px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = style.letterColor;
        ctx.fillText(text, (box.x + box.width / 2) * scale, (box.y + box.height / 2) * scale);
        ctx.restore();
    }

    return canvas;
};

export const renderPng = async (scene: Scene, style: FigureStyle, urls: Record<string, string>): Promise<Blob> => {
    const canvas = await renderCanvas(scene, style, urls);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('The image is too large for this browser; lower the DPI or width');
    return new Blob([setPngDpi(new Uint8Array(await blob.arrayBuffer()), style.dpi)], { type: 'image/png' });
};
