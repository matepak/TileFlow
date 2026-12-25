import { defaultLayoutSettings } from '../constants/defaultSettings';
import type { LayoutSettings, LayoutType } from '../types';

export interface Configuration {
    settings: LayoutSettings;
    layoutType: LayoutType;
}

const allowed: Record<string, readonly string[]> = {
    lastRowBehavior: ['justify', 'left', 'fill'],
    type: ['label', 'filename', 'size', 'none'],
    direction: ['asc', 'desc'],
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** Takes each value from `input` only if it has the same shape as the default. */
const merge = <T>(defaults: T, input: unknown, key = ''): T => {
    if (isRecord(defaults)) {
        const source = isRecord(input) ? input : {};
        return Object.fromEntries(
            Object.entries(defaults).map(([k, v]) => [k, merge(v, source[k], k)])
        ) as T;
    }
    if (typeof input !== typeof defaults) return defaults;
    if (typeof input === 'number' && !(Number.isFinite(input) && input >= 0)) return defaults;
    if (allowed[key] && !allowed[key].includes(input as string)) return defaults;
    return input as T;
};

export const serializeConfig = (settings: LayoutSettings, layoutType: LayoutType): string =>
    JSON.stringify({ settings, layoutType, timestamp: new Date().toISOString() }, null, 2);

export const parseConfig = (json: string): Configuration => {
    let data: unknown;
    try {
        data = JSON.parse(json);
    } catch {
        throw new Error('Invalid configuration: not a JSON file');
    }
    if (!isRecord(data) || !isRecord(data.settings)) {
        throw new Error('Invalid configuration: missing settings');
    }
    const settings = merge(defaultLayoutSettings, data.settings);
    settings.forceImagesPerRow.count = Math.max(1, Math.round(settings.forceImagesPerRow.count));
    return { settings, layoutType: data.layoutType === 'packery' ? 'packery' : 'row' };
};
