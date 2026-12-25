export interface Hsv {
    /** Degrees, 0 to 360. */
    h: number;
    s: number;
    v: number;
}

export const toRgb = (hex: string): number[] => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

export const fromRgb = (rgb: number[]): string =>
    `#${rgb.map(channel => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;

export const hexToHsv = (hex: string): Hsv => {
    const [r, g, b] = toRgb(hex).map(channel => channel / 255);
    const max = Math.max(r, g, b);
    const range = max - Math.min(r, g, b);
    const sector = !range ? 0 : max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
    return { h: sector * 60, s: max ? range / max : 0, v: max };
};

export const hsvToHex = ({ h, s, v }: Hsv): string => fromRgb([5, 3, 1].map(n => {
    const k = (n + h / 60) % 6;
    return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)));
}));

const GAP = 6;
const EDGE = 8;

interface Size {
    width: number;
    height: number;
}

/** Right-aligned below the anchor, above it if there is no room, and always inside the window. */
export const popoverPosition = (
    anchor: { left: number; right: number; top: number; bottom: number },
    size: Size,
    window: Size
): { left: number; top: number } => {
    const clamp = (value: number, room: number) => Math.max(EDGE, Math.min(value, room - EDGE));
    const below = anchor.bottom + GAP;
    const top = below + size.height <= window.height - EDGE ? below : anchor.top - GAP - size.height;
    return {
        left: clamp(anchor.right - size.width, window.width - size.width),
        top: clamp(top, window.height - size.height),
    };
};
