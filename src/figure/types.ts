import type { Annotation, Calibration, Inset, ScaleBar } from './annotations';
import { builtInProfiles, parseProfile, type Profile } from './profile';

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
    annotations?: Annotation[];
    scaleBar?: ScaleBar;
    inset?: Inset;
}

export const letterStyles = ['A', 'A)', '(a)', 'a', 'none'] as const;
export type LetterStyle = (typeof letterStyles)[number];

export const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
export type Corner = (typeof corners)[number];

/** `blocks` follows the layout structure; `rows` reads across the figure. */
export const letterOrders = ['blocks', 'rows'] as const;
export type LetterOrder = (typeof letterOrders)[number];

export const barLabels = ['labelled', 'mute'] as const;

export interface FigureStyle {
    /** Appearance of marks, see `appearance.ts`. */
    css: string;
    lineWidthPt: number;
    scaleBarLabel: (typeof barLabels)[number];
    letterOrder: LetterOrder;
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
    title: string;
    note: string;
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
    /** The imported file, when `blob` is a converted copy (TIFF). */
    original?: Blob;
}

export type Assets = Record<string, Asset>;

/** Field values per asset id; fields of other profiles are kept. */
export type Metadata = Record<string, Record<string, string>>;

export interface Project {
    version: 1;
    name: string;
    figures: Figure[];
    profile: Profile;
    metadata: Metadata;
    /** Per asset: real size of a pixel, and areas hidden wherever the image is used. */
    calibrations: Record<string, Calibration>;
    redactions: Record<string, Rect[]>;
}

export const defaultStyle: FigureStyle = {
    widthMm: 170,
    gapMm: 1,
    dpi: 300,
    background: '#ffffff',
    letterStyle: 'A',
    letterOrder: 'blocks',
    lineWidthPt: 0.75,
    css: '',
    scaleBarLabel: 'labelled',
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
    id: newId(), name, title: '', note: '', style, layout: null, panels: {},
});

export const createProject = (): Project => ({
    version: 1, name: 'Untitled', figures: [createFigure('Fig. 1')], profile: builtInProfiles[0], metadata: {},
    calibrations: {}, redactions: {},
});

export const upgradeStyle = (stored: Partial<FigureStyle>): FigureStyle => {
    const style = { ...defaultStyle, ...stored };
    // Before style sheets the default line was twice as heavy; a width someone chose stays.
    if (stored.css === undefined && stored.lineWidthPt === 1.5) style.lineWidthPt = defaultStyle.lineWidthPt;
    return style;
};

/** Fills in what projects saved by earlier stages do not have. */
export const upgradeProject = (project: Project): Project => ({
    ...project,
    name: project.name ?? 'Untitled',
    profile: project.profile ? parseProfile(project.profile) : builtInProfiles[0],
    metadata: project.metadata ?? {},
    calibrations: project.calibrations ?? {},
    redactions: project.redactions ?? {},
    figures: project.figures.map(figure => ({
        ...figure,
        title: figure.title ?? '',
        note: figure.note ?? '',
        style: upgradeStyle(figure.style),
    })),
});
