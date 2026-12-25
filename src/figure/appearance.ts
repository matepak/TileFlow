/**
 * A small CSS-like style sheet for the things drawn over images. It is not the browser's CSS: screen,
 * PNG, TIFF, SVG and PDF are drawn separately, so only properties all of them support exist.
 * Lengths are turned into millimetres. Privacy masks and images cannot be styled.
 */
export const selectors = ['arrow', 'box', 'ellipse', 'outline', 'region', 'text', 'north', 'scale-bar', 'inset'] as const;
export type Selector = (typeof selectors)[number];

export interface Declarations {
    'stroke-width'?: number;
    'halo-width'?: number;
    'halo-color'?: string;
    'halo-opacity'?: number;
    opacity?: number;
    'fill-opacity'?: number;
    'head-size'?: number;
    'head-angle'?: number;
    'head-style'?: 'filled' | 'open';
    dash?: number[];
    'font-size'?: number;
    color?: string;
}
export type Property = keyof Declarations;

const line: Property[] = ['stroke-width', 'halo-width', 'halo-color', 'halo-opacity', 'opacity'];
const area: Property[] = [...line, 'dash', 'fill-opacity'];
const writing: Property[] = ['halo-width', 'halo-color', 'halo-opacity', 'opacity', 'font-size'];

export const allowed: Record<Selector, Property[]> = {
    arrow: [...line, 'dash', 'head-size', 'head-angle', 'head-style'],
    box: area,
    ellipse: area,
    outline: area,
    region: area,
    text: writing,
    north: [...writing, 'stroke-width'],
    'scale-bar': [...line, 'font-size', 'color'],
    inset: [...line, 'dash', 'color'],
};

export type Appearance = Record<Selector, Declarations>;

const PT = 25.4 / 72;

const length = (value: string, max = 40): number | undefined => {
    const match = /^(\d*\.?\d+)\s*(pt|mm)?$/.exec(value);
    if (!match) return undefined;
    const mm = Number(match[1]) * (match[2] === 'mm' ? 1 : PT);
    return mm <= max * PT ? mm : undefined;
};
const between = (min: number, max: number) => (value: string) => {
    const number = /^\d*\.?\d+$/.test(value) ? Number(value) : NaN;
    return number >= min && number <= max ? number : undefined;
};
const hex = (value: string) => (/^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : undefined);

const parsers: { [P in Property]: (value: string) => Declarations[P] } = {
    'stroke-width': value => length(value, 20),
    'halo-width': value => length(value, 10),
    'halo-color': hex,
    'halo-opacity': between(0, 1),
    opacity: between(0, 1),
    'fill-opacity': between(0, 1),
    'head-size': between(2, 20),
    'head-angle': between(10, 60),
    'head-style': value => (value === 'filled' || value === 'open' ? value : undefined),
    dash: value => {
        if (value === 'none') return [];
        const parts = value.split(/[\s,]+/).map(part => length(part));
        return parts.every(part => part !== undefined && part > 0) ? (parts as number[]) : undefined;
    },
    'font-size': value => length(value, 72) || undefined,
    color: hex,
};

export const parseAppearance = (css: string): { rules: Appearance; errors: string[] } => {
    const rules = Object.fromEntries(selectors.map(name => [name, {}])) as Appearance;
    const errors: string[] = [];
    const stray = (text: string) => text.trim() && errors.push(`Text outside a rule: "${text.trim().slice(0, 30)}"`);

    const rest = css.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/([^{}]*)\{([^{}]*)\}/g, (_, head: string, body: string) => {
        const targets = head.split(',').map(name => name.trim().toLowerCase()).flatMap((name): Selector[] => {
            if (name === '*') return [...selectors];
            if ((selectors as readonly string[]).includes(name)) return [name as Selector];
            errors.push(`Unknown selector "${name}"`);
            return [];
        });
        const all = head.trim() === '*';
        for (const declaration of body.split(';')) {
            if (!declaration.trim()) continue;
            const [property, value = ''] = declaration.split(':').map(part => part.trim());
            const key = property.toLowerCase() as Property;
            for (const target of targets) {
                if (!allowed[target].includes(key)) {
                    // "*" means "wherever it applies".
                    if (!all || !(key in parsers)) errors.push(`${all ? '*' : target}: "${property}" does not apply`);
                    continue;
                }
                const parsed = parsers[key](value.toLowerCase());
                if (parsed === undefined) errors.push(`${all ? '*' : target}: "${value}" is not a valid ${key}`);
                else (rules[target] as Record<string, unknown>)[key] = parsed;
            }
        }
        return ' ';
    });
    stray(rest);
    return { rules, errors: [...new Set(errors)] };
};

export const presets = {
    Subtle: '',
    Strong: `* { halo-width: 0.6pt; halo-opacity: 1 }
arrow, box, ellipse, outline, region { stroke-width: 1.5pt }
scale-bar { stroke-width: 3pt }`,
    Flat: '* { halo-width: 0 }',
} as const;
