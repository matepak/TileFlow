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
    color: ColorName;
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
}

export interface Inset {
    region: Rect;
    corner: Corner;
    /** Width as a fraction of the panel. */
    size: number;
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

export type Shape =
    | { kind: 'line'; id: string; points: Point[]; color: string; width: number }
    | { kind: 'polygon'; id: string; points: Point[]; stroke?: string; fill?: string; fillOpacity?: number; width: number }
    | { kind: 'ellipse'; id: string; center: Point; rx: number; ry: number; color: string; width: number }
    | { kind: 'text'; id: string; at: Point; text: string; size: number; color: string }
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

export const haloFor = (color: string): string => (color === colors.black || color === colors.blue ? '#ffffff' : '#000000');

/** `at` converts image pixels to millimetres in the figure. */
export const annotationShapes = (
    annotation: Annotation,
    at: (point: Point) => Point,
    width: number,
    textSize: number
): Shape[] => {
    const { id, type } = annotation;
    const color = colors[annotation.color];
    const points = annotation.points.map(at);
    const [from, to] = points;

    if (type === 'arrow') {
        const angle = Math.atan2(to.y - from.y, to.x - from.x);
        const size = width * 6;
        const wing = (turn: number) => ({ x: to.x - size * Math.cos(angle + turn), y: to.y - size * Math.sin(angle + turn) });
        const neck = { x: to.x - size * 0.7 * Math.cos(angle), y: to.y - size * 0.7 * Math.sin(angle) };
        return [
            { kind: 'line', id, points: [from, neck], color, width },
            { kind: 'polygon', id, points: [to, wing(0.45), wing(-0.45)], fill: color, stroke: haloFor(color), width: width / 4 },
        ];
    }
    if (type === 'box') return [{ kind: 'polygon', id, points: corners4(boundsOf(points)), stroke: color, width }];
    if (type === 'ellipse') {
        const box = boundsOf(points);
        const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        return [{ kind: 'ellipse', id, center, rx: box.width / 2, ry: box.height / 2, color, width }];
    }
    if (type === 'outline') return [{ kind: 'polygon', id, points, stroke: color, width }];
    if (type === 'region') return [{ kind: 'polygon', id, points, stroke: color, fill: color, fillOpacity: 0.35, width }];
    if (type === 'text') return [{ kind: 'text', id, at: from, text: annotation.text ?? '', size: textSize, color }];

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
            kind: 'polygon', id, fill: color, stroke: haloFor(color), width: width / 4,
            points: [place(length / 2, 0), place(-length / 2, length / 5), place(-length / 4, 0), place(-length / 2, -length / 5)],
        },
        { kind: 'text', id, at: place(length / 2 + textSize * 0.7, 0), text: 'N', size: textSize, color },
    ];
};
