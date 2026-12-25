import { beforeEach, describe, expect, it } from 'vitest';
import { defaultPreferences, loadPreferences, newProjectFrom, savePreferences } from '../preferences';

beforeEach(() => localStorage.clear());

describe('preferences', () => {
    it('keeps valid values and replaces anything odd with the default', () => {
        localStorage.setItem('tileflow.preferences', JSON.stringify(
            { theme: 'light', rulers: 'yes', lineWidthPt: -3, markColor: 'url(x)', exportFormat: 'TIFF', photographer: 'M. P.' }));
        expect(loadPreferences()).toEqual({ ...defaultPreferences, theme: 'light', exportFormat: 'TIFF', photographer: 'M. P.' });
        localStorage.setItem('tileflow.preferences', 'not json');
        expect(loadPreferences()).toEqual(defaultPreferences);
    });
    it('remembers the theme chosen before there were preferences', () => {
        localStorage.setItem('tileflow.theme', 'light');
        expect(loadPreferences().theme).toBe('light');
    });
    it('shapes new projects', () => {
        savePreferences({ profileId: 'archaeology', lineWidthPt: 2, css: '* { halo-width: 0 }' });
        const project = newProjectFrom(loadPreferences());
        expect(project.profile.id).toBe('archaeology');
        expect(project.figures[0].style).toMatchObject({ dpi: 600, lineWidthPt: 2, css: '* { halo-width: 0 }' });
        expect(newProjectFrom({ ...loadPreferences(), profileId: 'gone' }).profile.id).toBe('general');
    });
});
