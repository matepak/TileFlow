import type { Appearance, Declarations } from './appearance';
import { splitAlpha } from './color';
import type { Corner, Rect } from './types';

export interface Point {
    x: number;
    y: number;
}

/** Okabe-Ito colours, distinguishable with common colour blindness. */
export const colors = {
    white: '#ffffff', black: '#000000', yellow: '#f0e442', orange: '#e69f00',
    'sky blue': '#56b4e9', green: '#009e73', blue: '#0072b2', red: '#d55e00',
} as const;
export type ColorName = keyof typeof colors;

export const annotationTypes = ['arrow', 'box', 'ellipse', 'outline', 'region', 'text', 'north'] as const;
export type AnnotationType = (typeof annotationTypes)[number];

/** Points are in source-image pixels, so marks survive cropping and re-layout. */
export interface Annotation {
    id: string;
    type: AnnotationType;
    /** A palette name, or a custom colour as in `color.ts`. */
    color: string;
    /** Box behind a text annotation. */
    background?: string;
    meaning: string;
    points: Point[];
    text?: string;
}

export const units = { 'µm': 1e-3, mm: 1, cm: 10, m: 1000, km: 1e6 } as const;
export type Unit = keyof typeof units;

export const convert = (value: number, from: Unit, to: Unit): number => (value * units[from]) / units[to];

export interface Calibration {
    unitPerPx: number;
    unit: Unit;
}

export interface ScaleBar {
    length: number;
    unit: Unit;
    corner: Corner;
    color?: string;
}

export interface Inset {
    region: Rect;
    corner: Corner;
    /** Width as a fraction of the panel. */
    size: number;
    color?: string;
}

/** First corner, bottom ones first, that nothing else in the panel uses. */
export const freeCorner = (taken: (Corner | undefined)[]): Corner =>
    (['bottom-right', 'bottom-left', 'top-right', 'top-left'] as const).find(c => !taken.includes(c)) ?? 'bottom-right';

/** The nearest of 1, 2 or 5 times a power of ten, not above the value. */
export const niceLength = (value: number): number => {
    const power = 10 ** Math.floor(Math.log10(value));
    const step = [5, 2, 1].find(s => s * power <= value) ?? 1;
    return Number((step * power).toPrecision(1));
};

export const scaleBarDefault = (visiblePx: number, calibration: Calibration): { length: number; unit: Unit } => {
    const length = visiblePx * calibration.unitPerPx * 0.2;
    // Keep the number readable: below 1 mm use µm, from 1 m up use m.
    let unit: Unit = calibration.unit;
    const mm = convert(length, calibration.unit, 'mm');
    if (mm < 1) unit = 'µm';
    else if (mm >= 1e6) unit = 'km';
    else if (mm >= 1000) unit = 'm';
    else if (calibration.unit !== 'cm') unit = 'mm';
    return { length: niceLength(convert(length, calibration.unit, unit)), unit };
};

/** The contrasting edge that keeps a mark visible on any image. `width` is what shows beside it. */
export interface Halo {
    color: string;
    width: number;
    opacity: number;
}

/** What a stroked or filled shape may carry besides its geometry. */
interface Paint {
    halo?: Halo;
    opacity?: number;
    dash?: number[];
}

export type Shape =
    | ({ kind: 'line'; id: string; points: Point[]; color: string; width: number } & Paint)
    | ({ kind: 'polygon'; id: string; points: Point[]; stroke?: string; fill?: string; fillOpacity?: number; width: number } & Paint)
    | ({ kind: 'ellipse'; id: string; center: Point; rx: number; ry: number; color: string; width: number;
        fill?: string; fillOpacity?: number } & Paint)
    | ({ kind: 'text'; id: string; at: Point; text: string; size: number; color: string } & Paint)
    | { kind: 'image'; id: string; rect: Rect; source: Rect };

export const corners4 = ({ x, y, width, height }: Rect): Point[] =>
    [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }];

export const boundsOf = (points: Point[]): Rect => {
    const xs = points.map(p => p.x);
    const ys = points.map(p => p.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
};

export const colorHex = (color: string): string => (colors as Record<string, string>)[color] ?? color;

/** What the legend calls a colour. */
export const colorName = (color: string): string => {
    if (color in colors) return color;
    const [hex] = splitAlpha(color.toLowerCase());
    const known = Object.entries(colors).find(([, value]) => value === hex);
    if (known) return known[0];
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b);
    const range = max - Math.min(r, g, b);
    if (max < 0.2) return 'black';
    if (range / max < 0.15) return max > 0.85 ? 'white' : 'grey';
    const sector = max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
    const hue = sector * 60;
    if (hue < 15 || hue >= 345) return 'red';
    if (hue < 45) return max < 0.6 ? 'brown' : 'orange';
    if (hue < 70) return 'yellow';
    if (hue < 165) return 'green';
    if (hue < 195) return 'cyan';
    if (hue < 255) return 'blue';
    return hue < 290 ? 'purple' : 'pink';
};

/** White around dark colours, black around the rest. */
export const haloFor = (color: string): string => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.4 ? '#ffffff' : '#000000';
};

export const paint = (color: string, rule: Declarations, haloPt = 0.35, haloOpacity = 0.55) => {
    const width = rule['halo-width'] ?? (haloPt * 25.4) / 72;
    return {
        halo: width > 0
            // A see-through mark gets an equally see-through edge.
            ? { color: rule['halo-color'] ?? haloFor(color), width, opacity: (rule['halo-opacity'] ?? haloOpacity) * splitAlpha(color)[1] }
            : undefined,
        opacity: rule.opacity ?? 1,
        dash: rule.dash?.length ? rule.dash : undefined,
    };
};

/** Text needs a somewhat stronger edge than lines to stay readable. */
export const textPaint = (color: string, rule: Declarations) => {
    const { halo, opacity } = paint(color, rule, 0.45, 0.7);
    return { halo, opacity };
};

/** `at` converts image pixels to millimetres in the figure. */
export const annotationShapes = (
    annotation: Annotation,
    at: (point: Point) => Point,
    lineWidth: number,
    letterSize: number,
    rules: Appearance,
    measure: (text: string, size: number) => number
): Shape[] => {
    const { id, type } = annotation;
    const rule = rules[type];
    const color = colorHex(annotation.color);
    const points = annotation.points.map(at);
    const [from, to] = points;
    const width = rule['stroke-width'] ?? lineWidth;
    const textSize = rule['font-size'] ?? letterSize;
    const style = paint(color, rule);

    if (type === 'arrow') {
        const angle = Math.atan2(to.y - from.y, to.x - from.x);
        const size = width * (rule['head-size'] ?? 8);
        const spread = ((rule['head-angle'] ?? 22) * Math.PI) / 180;
        const wing = (turn: number) => ({ x: to.x - size * Math.cos(angle + turn), y: to.y - size * Math.sin(angle + turn) });
        if (rule['head-style'] === 'open') {
            return [
                { kind: 'line', id, points: [from, to], color, width, ...style },
                { kind: 'line', id, points: [wing(spread), to, wing(-spread)], color, width, ...style, dash: undefined },
            ];
        }
        // See-through shafts stop at the head; solid ones reach into it, leaving no seam.
        const depth = size * Math.cos(spread) * (splitAlpha(color)[1] < 1 ? 1 : 0.8);
        const neck = { x: to.x - depth * Math.cos(angle), y: to.y - depth * Math.sin(angle) };
        return [
            { kind: 'line', id, points: [from, neck], color, width, ...style },
            { kind: 'polygon', id, points: [to, wing(spread), wing(-spread)], fill: color, width: 0, ...style, dash: undefined },
        ];
    }
    const fillOpacity = rule['fill-opacity'] ?? (type === 'region' ? 0.18 : 0);
    const fill = fillOpacity > 0 ? { fill: color, fillOpacity } : {};
    if (type === 'box') return [{ kind: 'polygon', id, points: corners4(boundsOf(points)), stroke: color, width, ...fill, ...style }];
    if (type === 'ellipse') {
        const box = boundsOf(points);
        const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        return [{ kind: 'ellipse', id, center, rx: box.width / 2, ry: box.height / 2, color, width, ...fill, ...style }];
    }
    if (type === 'outline' || type === 'region') {
        return [{ kind: 'polygon', id, points, stroke: color, width, ...fill, ...style }];
    }
    const writing = textPaint(color, rule);
    if (type === 'text') {
        const text = annotation.text ?? '';
        const word: Shape = { kind: 'text', id, at: from, text, size: textSize, color, ...writing };
        if (!annotation.background || !text) return [word];
        const width = measure(text, textSize) + textSize * 0.5;
        const height = textSize * 1.3;
        const box = { x: from.x - width / 2, y: from.y - height / 2, width, height };
        return [
            { kind: 'polygon', id, points: corners4(box), fill: annotation.background, width: 0, opacity: writing.opacity },
            { ...word, halo: undefined },
        ];
    }

    // Dragged towards north; a plain click means north is up.
    const angle = to && Math.hypot(to.x - from.x, to.y - from.y) > textSize
        ? Math.atan2(to.y - from.y, to.x - from.x) : -Math.PI / 2;
    const length = textSize * 2.5;
    const place = (along: number, across: number) => ({
        x: from.x + along * Math.cos(angle) - across * Math.sin(angle),
        y: from.y + along * Math.sin(angle) + across * Math.cos(angle),
    });
    return [
        {
            kind: 'polygon', id, fill: color, width: 0, ...style, dash: undefined,
            points: [place(length / 2, 0), place(-length / 2, length / 7), place(-length / 4, 0), place(-length / 2, -length / 7)],
        },
        { kind: 'text', id, at: place(length / 2 + textSize * 0.7, 0), text: 'N', size: textSize, color, ...writing },
    ];
};
