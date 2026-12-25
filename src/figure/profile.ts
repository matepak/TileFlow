import { letterStyles, type LetterStyle } from './types';

export const fieldKinds = ['text', 'taxon', 'consent'] as const;
export type FieldKind = (typeof fieldKinds)[number];

export interface Field {
    key: string;
    label: string;
    kind: FieldKind;
    required: boolean;
}

export interface Profile {
    id: string;
    name: string;
    fields: Field[];
    style: { widthMm: number; dpi: number; letterStyle: LetterStyle; letterSizePt: number };
    /** `panel` is a caption template; `creditField` is grouped at the end of the caption. */
    caption: { panel: string; creditField: string; creditLabel: string };
    /** 0 means no limit. */
    limits: {
        titleWords: number;
        legendWords: number;
        maxHeightMm: number;
        minDpi: number;
        minTextPt: number;
    };
    requireScale: boolean;
}

const field = (key: string, label: string, required = false, kind: FieldKind = 'text'): Field =>
    ({ key, label, kind, required });

const credit = [field('photographer', 'Photographer'), field('licence', 'Licence')];
const caption = (panel: string) => ({ panel, creditField: 'photographer', creditLabel: 'Photos' });
const limits = (titleWords: number, legendWords: number, maxHeightMm: number) =>
    ({ titleWords, legendWords, maxHeightMm, minDpi: 300, minTextPt: 6 });
const style = { widthMm: 170, dpi: 300, letterStyle: 'A' as const, letterSizePt: 10 };

// Journal numbers are starting points; authors check them against current guidelines.
export const builtInProfiles: Profile[] = [
    {
        id: 'general', name: 'General', style, limits: limits(0, 0, 0), requireScale: false,
        fields: [field('description', 'Description'), ...credit, field('consent', 'Consent', false, 'consent')],
        caption: caption('{description}'),
    },
    {
        id: 'natural-history', name: 'Natural history (MycoKeys)',
        style: { ...style, widthMm: 167 }, limits: limits(15, 300, 242), requireScale: true,
        fields: [
            field('taxon', 'Taxon', false, 'taxon'), field('localName', 'Local name'), field('description', 'Description'),
            field('voucher', 'Voucher'), field('locality', 'Locality'), field('date', 'Date'),
            ...credit,
        ],
        caption: caption('[{localName} ][(*{taxon}*)][, {description}][, voucher {voucher}]'),
    },
    {
        id: 'ethnobiology', name: 'Ethnobiology (BMC)', style, limits: limits(15, 300, 225), requireScale: false,
        fields: [
            field('taxon', 'Taxon', true, 'taxon'), field('localName', 'Local name'), field('description', 'Description'),
            field('voucher', 'Voucher'), field('people', 'People shown'), field('consent', 'Consent', true, 'consent'),
            field('photographer', 'Photographer', true), field('licence', 'Licence'),
        ],
        caption: caption('[{localName} ][(*{taxon}*)][, {description}][, {people}]'),
    },
    {
        id: 'archaeology', name: 'Archaeology', style: { ...style, dpi: 600, letterSizePt: 9 }, limits: limits(0, 0, 0), requireScale: true,
        fields: [
            field('object', 'Object'), field('inventory', 'Inventory number'), field('material', 'Material'),
            field('context', 'Context'), field('date', 'Date'), ...credit,
        ],
        caption: caption('{object}[, {material}][, {context}][, {date}][ (inv. no. {inventory})]'),
    },
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** Field keys end up as object keys and CSV headers, so some names are reserved. */
export const isFieldKey = (key: string): boolean =>
    /^[A-Za-z][A-Za-z0-9_-]*$/.test(key) && !(key in {}) && !['file', 'panel', 'prototype'].includes(key.toLowerCase());

export const parseProfile = (data: unknown): Profile => {
    const fail = (): never => {
        throw new Error('This is not a valid profile');
    };
    const text = (value: unknown): string => (typeof value === 'string' ? value : fail());
    const count = (value: unknown, min: number): number =>
        typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fail();

    if (!isRecord(data) || !Array.isArray(data.fields) || !isRecord(data.style)
        || !isRecord(data.caption) || !isRecord(data.limits)) return fail();

    const fields = data.fields.map((f): Field => {
        if (!isRecord(f) || !isFieldKey(text(f.key)) || !text(f.label).trim()
            || !fieldKinds.includes(f.kind as FieldKind) || typeof f.required !== 'boolean') return fail();
        return { key: text(f.key), label: text(f.label), kind: f.kind as FieldKind, required: f.required };
    });
    if (new Set(fields.map(f => f.key)).size !== fields.length
        || new Set(fields.map(f => f.label)).size !== fields.length) return fail();
    // Profiles saved before the print checks lack their limits.
    const fallback = builtInProfiles.find(p => p.id === data.id);
    const stored = data.limits;
    const limit = (key: keyof Profile['limits']) => count(stored[key] ?? fallback?.limits[key] ?? 0, 0);
    const requireScale = data.requireScale ?? fallback?.requireScale ?? false;
    if (typeof requireScale !== 'boolean') return fail();
    const { letterStyle } = data.style;
    if (!letterStyles.includes(letterStyle as LetterStyle)) return fail();

    return {
        id: text(data.id),
        name: text(data.name).trim() || fail(),
        fields,
        style: {
            widthMm: count(data.style.widthMm, 20),
            dpi: count(data.style.dpi, 72),
            letterStyle: letterStyle as LetterStyle,
            letterSizePt: count(data.style.letterSizePt, 5),
        },
        caption: {
            panel: text(data.caption.panel),
            creditField: text(data.caption.creditField),
            creditLabel: text(data.caption.creditLabel),
        },
        limits: {
            titleWords: limit('titleWords'),
            legendWords: limit('legendWords'),
            maxHeightMm: limit('maxHeightMm'),
            minDpi: limit('minDpi'),
            minTextPt: limit('minTextPt'),
        },
        requireScale,
    };
};
