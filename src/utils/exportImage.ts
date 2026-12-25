import { LABEL_FONT_FAMILY, LABEL_LINE_HEIGHT } from '../constants/defaultSettings';
import type { LayoutSettings, Scene, SceneItem } from '../types';
import { downloadBlob } from './downloadBlob';
import { exportScale, hexToRgba, loadImage, setPngDpi } from './imageUtils';

const drawLabel = (ctx: CanvasRenderingContext2D, item: SceneItem, settings: LayoutSettings) => {
    const { fontSize, padding, fontColor, backgroundColor, backgroundOpacity } = settings.labels;
    const height = fontSize * LABEL_LINE_HEIGHT + padding * 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(item.x, item.y, item.width, item.height);
    ctx.clip();
    ctx.font = `${fontSize}px ${LABEL_FONT_FAMILY}`;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = hexToRgba(backgroundColor, backgroundOpacity);
    ctx.fillRect(item.x, item.y, ctx.measureText(item.image.label).width + padding * 2, height);
    ctx.fillStyle = fontColor;
    ctx.fillText(item.image.label, item.x + padding, item.y + height / 2);
    ctx.restore();
};

export const exportScene = async (scene: Scene, settings: LayoutSettings): Promise<void> => {
    const { dpi, widthMm } = settings.export;
    const scale = exportScale(scene.width, widthMm, dpi);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(scene.width * scale);
    canvas.height = Math.round(scene.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not available');

    ctx.scale(scale, scale);
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = settings.backgroundColor;
    ctx.fillRect(0, 0, scene.width, scene.height);

    for (const item of scene.items) {
        const img = await loadImage(item.image.src);
        ctx.drawImage(img, item.x, item.y, item.width, item.height);
        if (settings.labels.enabled && item.image.label) drawLabel(ctx, item, settings);
    }

    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('The image is too large for this browser; lower the DPI or width');
    const png = setPngDpi(new Uint8Array(await blob.arrayBuffer()), dpi);
    downloadBlob(new Blob([png], { type: 'image/png' }), `figure-${widthMm}mm-${dpi}dpi-${Date.now()}.png`);
};
