import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { colorHex, colors } from '../figure/annotations';
import { parseAppearance, presets } from '../figure/appearance';
import ColorField from './ColorField';
import { NumberField, SelectField } from './controls';
import { formats } from './exportFigure';
import { allProfiles, defaultPreferences, savePreferences, usePreferences } from './preferences';

const PreferencesDialog = ({ onClose }: { onClose: () => void }) => {
    const preferences = usePreferences();
    const ref = useRef<HTMLDivElement>(null);
    const { errors } = parseAppearance(preferences.css);
    const profiles = allProfiles();

    useEffect(() => {
        const before = document.activeElement as HTMLElement | null;
        ref.current?.focus();
        return () => before?.focus?.();
    }, []);

    const palette = (hex: string) => Object.entries(colors).find(([, value]) => value === hex)?.[0] ?? hex;

    return (
        <div className="overlay" onPointerDown={event => event.target === event.currentTarget && onClose()}>
            <div ref={ref} className="dialog preferences" role="dialog" aria-modal="true" aria-label="Preferences" tabIndex={-1}
                // Escape closes an open colour picker first.
                onKeyDown={event => event.key === 'Escape' && !document.querySelector('.color-panel') && onClose()}>
                <div className="section-head">
                    <h2>Preferences</h2>
                    <button className="icon" aria-label="Close preferences" onClick={onClose}><X size={16} /></button>
                </div>
                <p className="hint">Kept in this browser. Saved at once.</p>

                <section>
                    <h2>Interface</h2>
                    <SelectField label="Theme" value={preferences.theme} options={['system', 'light', 'dark'] as const}
                        onChange={theme => savePreferences({ theme })} />
                    <div className="field">
                        <label htmlFor="pref-rulers">Rulers on the canvas</label>
                        <input id="pref-rulers" type="checkbox" checked={preferences.rulers}
                            onChange={event => savePreferences({ rulers: event.target.checked })} />
                    </div>
                    <SelectField label="Default export format" value={preferences.exportFormat} options={formats}
                        onChange={exportFormat => savePreferences({ exportFormat })} />
                </section>

                <section>
                    <h2>New projects</h2>
                    <div className="field">
                        <label htmlFor="pref-profile">Profile for new projects</label>
                        <select id="pref-profile" value={preferences.profileId}
                            onChange={event => savePreferences({ profileId: event.target.value })}>
                            {profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                    </div>
                    <NumberField label="Line width (pt)" value={preferences.lineWidthPt} min={0.25} max={8} step={0.25}
                        onChange={lineWidthPt => savePreferences({ lineWidthPt })} />
                    <ColorField label="Annotation colour" value={colorHex(preferences.markColor)}
                        onChange={color => savePreferences({ markColor: palette(color) })} />
                    <span className="field-label">Appearance of marks</span>
                    <div className="buttons">
                        {(Object.keys(presets) as (keyof typeof presets)[]).map(name => (
                            <button key={name} aria-pressed={preferences.css === presets[name]}
                                onClick={() => savePreferences({ css: presets[name] })}>{name}</button>
                        ))}
                    </div>
                    <textarea aria-label="Default style sheet" rows={4} spellCheck={false} value={preferences.css}
                        onChange={event => savePreferences({ css: event.target.value.slice(0, 5000) })} />
                    {errors.length > 0 && <ul className="issues">{errors.map(error => <li key={error}>{error}</li>)}</ul>}
                </section>

                <section>
                    <h2>Author</h2>
                    <p className="hint">Filled in for images you add from now on, where the profile has these fields.</p>
                    {(['photographer', 'licence'] as const).map(key => (
                        <div className="field" key={key}>
                            <label htmlFor={`pref-${key}`}>{key === 'photographer' ? 'Photographer' : 'Licence'}</label>
                            <input id={`pref-${key}`} type="text" value={preferences[key]}
                                onChange={event => savePreferences({ [key]: event.target.value })} />
                        </div>
                    ))}
                </section>

                <button onClick={() => confirm('Reset all preferences?') && savePreferences(defaultPreferences)}>
                    Reset preferences
                </button>
            </div>
        </div>
    );
};

export default PreferencesDialog;
