import { describe, expect, it } from 'vitest';
import { parseConfig, serializeConfig } from '../configUtils';
import { defaultLayoutSettings } from '../../constants/defaultSettings';

describe('config', () => {
    it('round-trips settings and layout type', () => {
        const settings = { ...defaultLayoutSettings, rowHeight: 321 };
        expect(parseConfig(serializeConfig(settings, 'packery'))).toEqual({ settings, layoutType: 'packery' });
    });

    it('fills missing nested settings from defaults (old or partial files)', () => {
        const { settings, layoutType } = parseConfig('{"settings":{"rowHeight":150,"labels":{"fontSize":18}}}');
        expect(settings.rowHeight).toBe(150);
        expect(settings.labels).toEqual({ ...defaultLayoutSettings.labels, fontSize: 18 });
        expect(settings.export).toEqual(defaultLayoutSettings.export);
        expect(layoutType).toBe('row');
    });

    it('replaces values of the wrong type or outside the allowed set', () => {
        const { settings } = parseConfig('{"settings":{"rowHeight":"big","lastRowBehavior":"explode","labels":null}}');
        expect(settings).toEqual(defaultLayoutSettings);
    });

    it('rejects files that are not a configuration', () => {
        expect(() => parseConfig('{ nope')).toThrow(/Invalid configuration/);
        expect(() => parseConfig('{"foo":1}')).toThrow(/missing settings/);
    });
});
