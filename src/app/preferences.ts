import { useSyncExternalStore } from 'react';
import { colors } from '../figure/annotations';
import { hexColor } from '../figure/color';
import { builtInProfiles } from '../figure/profile';
import { createProject, defaultStyle, type Project } from '../figure/types';
import { formats, type Format } from './exportFigure';
import { loadProfiles } from './profileStore';

/** Settings of this browser, not of any project. */
export interface Preferences {
    theme: 'system' | 'light' | 'dark';
    rulers: boolean;
    profileId: string;
    lineWidthPt: number;
    css: string;
    markColor: string;
    exportFormat: Format;
    photographer: string;
    licence: string;
}

export const defaultPreferences: Preferences = {
    theme: 'system', rulers: true, profileId: 'general', lineWidthPt: defaultStyle.lineWidthPt, css: '',
    markColor: 'yellow', exportFormat: 'PNG', photographer: '', licence: '',
};

const KEY = 'tileflow.preferences';

const text = (value: unknown) => typeof value === 'string' && value.length <= 5000;
const valid: { [K in keyof Preferences]: (value: unknown) => boolean } = {
    theme: value => value === 'system' || value === 'light' || value === 'dark',
    rulers: value => typeof value === 'boolean',
    profileId: text,
    lineWidthPt: value => typeof value === 'number' && value >= 0.25 && value <= 8,
    css: text,
    markColor: value => typeof value === 'string' && (value in colors || hexColor.test(value)),
    exportFormat: value => (formats as readonly unknown[]).includes(value),
    photographer: text,
    licence: text,
};

const read = (): string | null => {
    try {
        return localStorage.getItem(KEY);
    } catch {
        return null;
    }
};

const parse = (stored: string | null): Preferences => {
    let data: Record<string, unknown> = {};
    try {
        data = JSON.parse(stored ?? '{}') ?? {};
        // The theme used to be stored by itself.
        data.theme ??= localStorage.getItem('tileflow.theme') ?? undefined;
    } catch {
        data = {};
    }
    return Object.fromEntries(Object.entries(defaultPreferences).map(([key, fallback]) =>
        [key, valid[key as keyof Preferences](data[key]) ? data[key] : fallback])) as unknown as Preferences;
};

// Kept in memory too, so settings work when storage is blocked.
let cache: { stored: string | null; value: Preferences } | null = null;
const listeners = new Set<() => void>();

export const loadPreferences = (): Preferences => {
    const stored = read();
    if (!cache || cache.stored !== stored) cache = { stored, value: parse(stored) };
    return cache.value;
};

export const savePreferences = (patch: Partial<Preferences>): void => {
    const value = { ...loadPreferences(), ...patch };
    const stored = JSON.stringify(value);
    try {
        localStorage.setItem(KEY, stored);
        cache = { stored, value };
    } catch {
        cache = { stored: read(), value };
    }
    listeners.forEach(listener => listener());
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    window.addEventListener('storage', listener);
    return () => {
        listeners.delete(listener);
        window.removeEventListener('storage', listener);
    };
};

export const usePreferences = (): Preferences => useSyncExternalStore(subscribe, loadPreferences);

export const allProfiles = () => [...builtInProfiles, ...loadProfiles()];

export const newProjectFrom = ({ profileId, lineWidthPt, css }: Preferences): Project => {
    const project = createProject();
    const profile = allProfiles().find(p => p.id === profileId) ?? builtInProfiles[0];
    return {
        ...project,
        profile,
        figures: project.figures.map(f => ({ ...f, style: { ...f.style, ...profile.style, lineWidthPt, css } })),
    };
};
