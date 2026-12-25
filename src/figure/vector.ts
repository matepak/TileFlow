import type { Halo, Point, Shape } from './annotations';
import { splitAlpha } from './color';
import { FONT_FAMILY, type Scene, type ScenePanel } from './compose';
import type { FigureStyle, Rect } from './types';

/** An image to prepare for a vector file: only the visible source area, masks burned in. */
export interface Raster {
    rect: Rect;
    source: Rect;
    width: number;
    height: number;
    /** In raster pixels. */
    masks: Rect[];
}

/** One raster for the panel image, then one for its inset. */
export const rasterPlan = (panel: ScenePanel, dpi: number): Raster[] => {
    const rasters: Raster[] = [];
    const add = (rect: Rect, source: Rect) => {
        // Never more pixels than the original holds.
        const width = Math.max(1, Math.round(Math.min(source.width, (rect.width / 25.4) * dpi)));
        const height = Math.max(1, Math.round((width * source.height) / source.width));
        rasters.push({ rect, source, width, height, masks: [] });
    };
    add(panel.rect, panel.source);

    for (const shape of panel.shapes) {
        if (shape.kind === 'image') add(shape.rect, shape.source);
        else if (shape.kind === 'polygon' && shape.id === 'mask') {
            const raster = rasters[rasters.length - 1];
            const scaleX = raster.width / raster.rect.width;
            const scaleY = raster.height / raster.rect.height;
            const xs = shape.points.map(p => (p.x - raster.rect.x) * scaleX);
            const ys = shape.points.map(p => (p.y - raster.rect.y) * scaleY);
            // Whole pixels, outwards.
            const x = Math.max(0, Math.floor(Math.min(...xs)));
            const y = Math.max(0, Math.floor(Math.min(...ys)));
            raster.masks.push({
                x, y,
                width: Math.min(raster.width, Math.ceil(Math.max(...xs))) - x,
                height: Math.min(raster.height, Math.ceil(Math.max(...ys))) - y,
            });
        }
    }
    return rasters;
};

const escape = (text: string) =>
    text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const attributes = (values: Record<string, string | number>) =>
    Object.entries(values).map(([k, v]) => `${k}="${escape(String(v))}"`).join(' ');

const element = (name: string, values: Record<string, string | number>, content?: string) =>
    content === undefined ? `<${name} ${attributes(values)}/>` : `<${name} ${attributes(values)}>${content}</${name}>`;

const path = (points: Point[]) => points.map(p => `${p.x},${p.y}`).join(' ');

const image = (rect: Rect, href: string) => element('image', { ...rect, preserveAspectRatio: 'none', href });

const writing = (shape: Extract<Shape, { kind: 'text' }>) => text(shape.at, shape.text, shape.size, shape.color, shape);

// Halos are separate elements: not every editor supports paint-order.
const text = (at: Point, content: string, size: number, fill: string, { halo, opacity = 1 }: Paint = {}) => {
    const base = {
        x: at.x, y: at.y + size * 0.35, 'font-size': size, 'font-family': FONT_FAMILY,
        'font-weight': 'bold', 'text-anchor': 'middle',
    };
    const outline = halo
        ? element('text', {
            ...base, fill: halo.color, stroke: halo.color, 'stroke-width': halo.width * 2, 'stroke-linejoin': 'round',
            'fill-opacity': halo.opacity * opacity, 'stroke-opacity': halo.opacity * opacity,
        }, escape(content))
        : '';
    const [rgb, alpha] = splitAlpha(fill);
    return outline + element('text', { ...base, fill: rgb, 'fill-opacity': alpha * opacity }, escape(content));
};

interface Paint {
    halo?: Halo;
    opacity?: number;
    dash?: number[];
}

const stroked = (name: string, geometry: Record<string, string | number>, color: string, width: number,
    { halo, opacity = 1, dash }: Paint) => {
    const [rgb, alpha] = splitAlpha(color);
    const one = (stroke: string, strokeWidth: number, strokeOpacity: number) => element(name, {
        ...geometry, fill: 'none', stroke, 'stroke-width': strokeWidth, 'stroke-opacity': strokeOpacity,
        'stroke-linejoin': 'round', ...(dash && { 'stroke-dasharray': dash.join(' ') }),
    });
    return (halo ? one(halo.color, width + halo.width * 2, halo.opacity * opacity) : '')
        + (width > 0 ? one(rgb, width, alpha * opacity) : '');
};

const shapeSvg = (shape: Exclude<Shape, { kind: 'image' }>): string => {
    const filled = (name: string, geometry: Record<string, string | number>, color: string, amount = 1) => {
        const [rgb, alpha] = splitAlpha(color);
        return element(name, { ...geometry, fill: rgb, 'fill-opacity': alpha * amount * (shape.opacity ?? 1) });
    };
    switch (shape.kind) {
        case 'text':
            return writing(shape);
        case 'line':
            return stroked('polyline', { points: path(shape.points) }, shape.color, shape.width, shape);
        case 'ellipse': {
            const geometry = { cx: shape.center.x, cy: shape.center.y, rx: shape.rx, ry: shape.ry };
            return (shape.fill ? filled('ellipse', geometry, shape.fill, shape.fillOpacity) : '')
                + stroked('ellipse', geometry, shape.color, shape.width, shape);
        }
        case 'polygon': {
            const geometry = { points: path(shape.points) };
            const fill = shape.fill ? filled('polygon', geometry, shape.fill, shape.fillOpacity) : '';
            return shape.stroke
                ? fill + stroked('polygon', geometry, shape.stroke, shape.width, shape)
                : stroked('polygon', geometry, shape.fill!, 0, shape) + fill;
        }
    }
};

/** `hrefs` holds, per panel, the data URLs of its rasters in `rasterPlan` order. */
export const toSvg = (scene: Scene, style: FigureStyle, hrefs: string[][]): string => {
    const panels = scene.panels.map((panel, index) => {
        const { rect, letter } = panel;
        let raster = 0;
        const content = image(rect, hrefs[index][raster++]) + panel.shapes.map(shape =>
            shape.kind === 'image' ? image(shape.rect, hrefs[index][raster++]) : shapeSvg(shape)).join('');
        const clipped = element('svg', { ...rect, viewBox: `${rect.x} ${rect.y} ${rect.width} ${rect.height}` }, content);
        if (!letter) return clipped;
        const { box } = letter;
        const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        return clipped + element('rect', { ...box, fill: splitAlpha(style.letterBackground)[0], 'fill-opacity': splitAlpha(style.letterBackground)[1] })
            + text(center, letter.text, letter.fontSize, style.letterColor);
    });
    return element('svg', {
        xmlns: 'http://www.w3.org/2000/svg',
        width: `${scene.width}mm`,
        height: `${scene.height}mm`,
        viewBox: `0 0 ${scene.width} ${scene.height}`,
    }, element('rect', { x: 0, y: 0, width: scene.width, height: scene.height, fill: style.background }) + panels.join(''));
};
