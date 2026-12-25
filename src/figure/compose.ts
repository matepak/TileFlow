import { layoutTree } from './layout';
import { panelOrder, type Zone } from './model';
import type { Asset, Assets, Crop, Figure, LetterStyle, Rect } from './types';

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
}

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
export const composeFigure = (figure: Figure, assets: Assets, measure: Measure): Scene | null => {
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
                const height = fontSize * 1.4;
                const [vertical, horizontal] = style.letterPosition.split('-');
                letter = {
                    text,
                    fontSize,
                    box: {
                        x: horizontal === 'left' ? rect.x : rect.x + rect.width - width,
                        y: vertical === 'top' ? rect.y : rect.y + rect.height - height,
                        width,
                        height,
                    },
                };
            }
            return { id, assetId: panels[id].assetId, rect, source: sources[id], letter };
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
