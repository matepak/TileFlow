import type { Scene } from '../figure/compose';
import { encodeTiff } from '../figure/tiff';
import type { FigureStyle } from '../figure/types';
import { toSvg } from '../figure/vector';
import { rasteriseScene, toDataUrl } from './rasterise';
import { renderCanvas, renderPng } from './renderPng';

export const formats = ['PNG', 'TIFF', 'SVG', 'PDF'] as const;
export type Format = (typeof formats)[number];

export const exportFigure = async (
    format: Format,
    scene: Scene,
    style: FigureStyle,
    urls: Record<string, string>
): Promise<Blob> => {
    if (format === 'PNG') return renderPng(scene, style, urls);
    if (format === 'TIFF') {
        const canvas = await renderCanvas(scene, style, urls);
        const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
        return new Blob([encodeTiff(data, canvas.width, canvas.height, style.dpi)], { type: 'image/tiff' });
    }

    const rasters = await rasteriseScene(scene, style.dpi, urls);
    if (format === 'SVG') {
        const hrefs = await Promise.all(rasters.map(blobs => Promise.all(blobs.map(toDataUrl))));
        return new Blob([toSvg(scene, style, hrefs)], { type: 'image/svg+xml' });
    }
    // Loaded on demand: the PDF library and font are large.
    const [{ renderPdf }, { default: fontUrl }] = await Promise.all([
        import('./exportPdf'),
        import('../assets/fonts/LiberationSans-Bold.ttf?url'),
    ]);
    const response = await fetch(fontUrl);
    if (!response.ok) throw new Error('The PDF font could not be loaded');
    const bytes = await Promise.all(rasters.map(blobs => Promise.all(blobs.map(async b => new Uint8Array(await b.arrayBuffer())))));
    const pdf = await renderPdf(scene, style, bytes, new Uint8Array(await response.arrayBuffer()));
    return new Blob([new Uint8Array(pdf)], { type: 'application/pdf' });
};
