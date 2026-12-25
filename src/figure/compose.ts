import { annotationShapes, colorHex, convert, corners4, paint, textPaint, type Point, type Shape } from './annotations';
import { parseAppearance } from './appearance';
import { layoutTree } from './layout';
import { panelOrder, type Zone } from './model';
import type { Asset, Assets, Corner, Crop, Figure, FigureStyle, LetterStyle, Panel, Project, Rect } from './types';

export const FONT_FAMILY = 'Arial, Helvetica, sans-serif';

export const ptToMm = (pt: number): number => (pt * 25.4) / 72;

export const cropRect = (asset: Pick<Asset, 'width' | 'height'>, crop: Crop): Rect => {
    const aspect = crop.aspect ?? asset.width / asset.height;
    const width = Math.min(asset.width, asset.height * aspect) / crop.zoom;
    const height = width / aspect;
    return { x: (asset.width - width) * crop.x, y: (asset.height - height) * crop.y, width, height };
};

export const effectiveDpi = (source: Rect, widthMm: number): number => Math.round(source.width / (widthMm / 25.4));

export const letterFor = (index: number, style: LetterStyle): string => {
    if (style === 'none') return '';
    let letters = '';
    for (let n = index; n >= 0; n = Math.floor(n / 26) - 1) letters = String.fromCharCode(65 + (n % 26)) + letters;
    if (style === 'A') return letters;
    if (style === 'A)') return `${letters})`;
    return style === 'a' ? letters.toLowerCase() : `(${letters.toLowerCase()})`;
};

export interface ScenePanel {
    id: string;
    assetId: string;
    rect: Rect;
    /** Visible part of the source image, in its pixels. */
    source: Rect;
    letter: { text: string; fontSize: number; box: Rect } | null;
    /** Drawn over the image in this order, clipped to the panel. */
    shapes: Shape[];
}

export type Extras = Pick<Project, 'calibrations' | 'redactions'>;
const noExtras: Extras = { calibrations: {}, redactions: {} };

const inCorner = (rect: Rect, corner: Corner, width: number, height: number, margin = 0): Rect => {
    const [vertical, horizontal] = corner.split('-');
    return {
        x: horizontal === 'left' ? rect.x + margin : rect.x + rect.width - width - margin,
        y: vertical === 'top' ? rect.y + margin : rect.y + rect.height - height - margin,
        width,
        height,
    };
};

const mapper = (source: Rect, rect: Rect) => (p: Point): Point => ({
    x: rect.x + ((p.x - source.x) * rect.width) / source.width,
    y: rect.y + ((p.y - source.y) * rect.height) / source.height,
});

/** Opaque boxes over the masked areas that fall inside a view of the image. */
const maskShapes = (masks: Rect[], source: Rect, rect: Rect): Shape[] => {
    const at = mapper(source, rect);
    // A little larger than asked, so resampling cannot leave a readable edge.
    const margin = 0.1;
    return masks.flatMap(mask => {
        const a = at(mask);
        const b = at({ x: mask.x + mask.width, y: mask.y + mask.height });
        const x = Math.max(a.x - margin, rect.x);
        const y = Math.max(a.y - margin, rect.y);
        const width = Math.min(b.x + margin, rect.x + rect.width) - x;
        const height = Math.min(b.y + margin, rect.y + rect.height) - y;
        return width > 0 && height > 0
            ? [{ kind: 'polygon' as const, id: 'mask', points: corners4({ x, y, width, height }), fill: '#000000', width: 0 }]
            : [];
    });
};

const panelShapes = (panel: Panel, rect: Rect, source: Rect, style: FigureStyle, extras: Extras, measure: Measure): Shape[] => {
    const at = mapper(source, rect);
    const line = ptToMm(style.lineWidthPt);
    const textSize = ptToMm(style.letterSizePt);
    const { rules } = parseAppearance(style.css);
    const masks = extras.redactions[panel.assetId] ?? [];
    const shapes = [
        ...maskShapes(masks, source, rect),
        ...(panel.annotations ?? []).flatMap(a => annotationShapes(a, at, line, textSize, rules, measure)),
    ];

    const { inset, scaleBar } = panel;
    if (inset) {
        const width = rect.width * inset.size;
        const view = inCorner(rect, inset.corner, width, (width * inset.region.height) / inset.region.width);
        const from = at(inset.region);
        const to = at({ x: inset.region.x + inset.region.width, y: inset.region.y + inset.region.height });
        const color = colorHex(inset.color ?? rules.inset.color ?? '#ffffff');
        const frame = { kind: 'polygon' as const, stroke: color, width: rules.inset['stroke-width'] ?? line, ...paint(color, rules.inset) };
        shapes.push(
            { ...frame, id: 'inset-source',
                points: corners4({ x: from.x, y: from.y, width: to.x - from.x, height: to.y - from.y }) },
            { kind: 'image', id: 'inset', rect: view, source: inset.region },
            ...maskShapes(masks, inset.region, view),
            { ...frame, id: 'inset-frame', points: corners4(view) },
        );
    }

    const calibration = extras.calibrations[panel.assetId];
    if (scaleBar && calibration) {
        const pixels = convert(scaleBar.length, scaleBar.unit, calibration.unit) / calibration.unitPerPx;
        const length = (pixels * rect.width) / source.width;
        const labelled = style.scaleBarLabel === 'labelled';
        const label = `${scaleBar.length} ${scaleBar.unit}`;
        const rule = rules['scale-bar'];
        const color = colorHex(scaleBar.color ?? rule.color ?? '#ffffff');
        const thickness = rule['stroke-width'] ?? line * 2;
        const size = rule['font-size'] ?? textSize;
        const width = Math.max(length, labelled ? measure(label, size) : 0);
        const box = inCorner(rect, scaleBar.corner, width, thickness + (labelled ? size * 1.2 : 0), textSize * 0.6);
        const x = box.x + (width - length) / 2;
        const y = box.y + box.height - thickness / 2;
        shapes.push({ kind: 'line', id: 'scale-bar', points: [{ x, y }, { x: x + length, y }], color, width: thickness,
            ...paint(color, rule) });
        if (labelled) {
            shapes.push({ kind: 'text', id: 'scale-bar', text: label, size, color,
                at: { x: box.x + width / 2, y: box.y + size * 0.6 }, ...textPaint(color, rule) });
        }
    }
    return shapes;
};

/** A composed figure in millimetres; the screen view and the export both draw it. */
export interface Scene {
    width: number;
    height: number;
    panels: ScenePanel[];
}

export type Measure = (text: string, fontSize: number) => number;

/** Panel ids row by row; tops within a quarter of a panel's height count as one row. */
const acrossRows = (ids: string[], rects: Record<string, Rect>): string[] => {
    const rows: string[][] = [];
    for (const id of [...ids].sort((a, b) => rects[a].y - rects[b].y)) {
        const row = rows[rows.length - 1];
        const first = row && rects[row[0]];
        if (first && rects[id].y - first.y < Math.min(first.height, rects[id].height) / 4) row.push(id);
        else rows.push([id]);
    }
    return rows.flatMap(row => row.sort((a, b) => rects[a].x - rects[b].x));
};

/** Returns null when the layout cannot fit the chosen width and gap. */
export const composeFigure = (
    figure: Figure,
    assets: Assets,
    measure: Measure,
    extras: Extras = noExtras
): Scene | null => {
    const { style, layout, panels } = figure;
    if (!layout) return { width: style.widthMm, height: 0, panels: [] };

    const sources = Object.fromEntries(Object.entries(panels).map(
        ([id, panel]) => [id, cropRect(assets[panel.assetId], panel.crop)]
    ));
    const result = layoutTree(layout, id => sources[id].width / sources[id].height, style.widthMm, style.gapMm);
    if (!result) return null;

    const fontSize = ptToMm(style.letterSizePt);
    const structure = panelOrder(layout);
    const order = style.letterOrder === 'rows' ? acrossRows(structure, result.rects) : structure;
    return {
        width: style.widthMm,
        height: result.height,
        panels: order.map((id, index) => {
            const rect = result.rects[id];
            const text = letterFor(index, style.letterStyle);
            let letter: ScenePanel['letter'] = null;
            if (text) {
                const width = measure(text, fontSize) + fontSize * 0.6;
                letter = { text, fontSize, box: inCorner(rect, style.letterPosition, width, fontSize * 1.4) };
            }
            const shapes = panelShapes(panels[id], rect, sources[id], style, extras, measure);
            return { id, assetId: panels[id].assetId, rect, source: sources[id], letter, shapes };
        }),
    };
};

/** Panel under a point, and which side of it a drop there means. */
export const hitTest = (scene: Scene, x: number, y: number): { id: string; zone: Zone } | null => {
    const panel = scene.panels.find(({ rect }) =>
        x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height);
    if (!panel) return null;
    const { rect } = panel;
    const edges: [Zone, number][] = [
        ['left', (x - rect.x) / rect.width],
        ['right', (rect.x + rect.width - x) / rect.width],
        ['top', (y - rect.y) / rect.height],
        ['bottom', (rect.y + rect.height - y) / rect.height],
    ];
    const [zone, distance] = edges.reduce((best, edge) => (edge[1] < best[1] ? edge : best));
    return { id: panel.id, zone: distance < 0.25 ? zone : 'center' };
};
