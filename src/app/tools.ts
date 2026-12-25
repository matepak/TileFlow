export const tools = [
    'select', 'arrow', 'box', 'ellipse', 'outline', 'region', 'text', 'north', 'calibrate', 'mask', 'inset',
] as const;
export type Tool = (typeof tools)[number];

export const toolNames: Record<Tool, string> = {
    select: 'Select', arrow: 'Arrow', box: 'Box', ellipse: 'Ellipse', outline: 'Outline', region: 'Region',
    text: 'Text', north: 'North', calibrate: 'Calibrate', mask: 'Mask', inset: 'Inset',
};

/** Single-key shortcuts, as in design programs. */
export const toolKeys: Record<string, Tool | 'hand'> = {
    v: 'select', h: 'hand', a: 'arrow', r: 'box', o: 'ellipse', t: 'text',
};
