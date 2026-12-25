export type Direction = 'row' | 'column';

export type LayoutNode =
    | { type: 'panel'; id: string }
    | { type: Direction; children: LayoutNode[] };

export interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** Non-destructive crop: `x`/`y` place the window within the leftover space (0..1). */
export interface Crop {
    aspect: number | null;
    zoom: number;
    x: number;
    y: number;
}

export interface Panel {
    assetId: string;
    crop: Crop;
}

export const letterStyles = ['A', 'A)', '(a)', 'a', 'none'] as const;
export type LetterStyle = (typeof letterStyles)[number];

export const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
export type Corner = (typeof corners)[number];

export interface FigureStyle {
    widthMm: number;
    gapMm: number;
    dpi: number;
    background: string;
    letterStyle: LetterStyle;
    letterSizePt: number;
    letterPosition: Corner;
    letterColor: string;
    letterBackground: string;
}

export interface Figure {
    id: string;
    name: string;
    style: FigureStyle;
    layout: LayoutNode | null;
    panels: Record<string, Panel>;
}

export interface Asset {
    id: string;
    name: string;
    width: number;
    height: number;
    blob: Blob;
}

export type Assets = Record<string, Asset>;

export interface Project {
    version: 1;
    figures: Figure[];
}

export const defaultStyle: FigureStyle = {
    widthMm: 170,
    gapMm: 1,
    dpi: 300,
    background: '#ffffff',
    letterStyle: 'A',
    letterSizePt: 10,
    letterPosition: 'top-left',
    letterColor: '#ffffff',
    letterBackground: '#000000',
};

export const defaultCrop: Crop = { aspect: null, zoom: 1, x: 0.5, y: 0.5 };

// crypto.randomUUID needs a secure context; the app is also served over plain HTTP.
export const newId = (): string =>
    Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, '0')).join('');

export const createFigure = (name: string, style: FigureStyle = defaultStyle): Figure => ({
    id: newId(), name, style, layout: null, panels: {},
});

export const createProject = (): Project => ({ version: 1, figures: [createFigure('Fig. 1')] });
