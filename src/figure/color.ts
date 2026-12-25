/** Colours are `#rrggbb`, or `#rrggbbaa` when see-through. */
export const hexColor = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;

export const splitAlpha = (color: string): [string, number] =>
    [color.slice(0, 7), color.length > 7 ? parseInt(color.slice(7), 16) / 255 : 1];

export const withAlpha = (color: string, alpha: number): string => {
    const byte = Math.round(alpha * 255);
    return color.slice(0, 7) + (byte < 255 ? byte.toString(16).padStart(2, '0') : '');
};
