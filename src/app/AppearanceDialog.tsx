import { useEffect } from 'react';
import { X } from 'lucide-react';
import { allowed, parseAppearance, presets, selectors } from '../figure/appearance';
import type { FigureStyle } from '../figure/types';
import { NumberField } from './controls';
import { savePreferences } from './preferences';

interface Props {
    style: FigureStyle;
    figures: number;
    onChange: (patch: Partial<FigureStyle>, key?: string) => void;
    onApplyAll: () => void;
    onClose: () => void;
}

const example = `arrow { head-style: open; stroke-width: 1pt }
box { dash: 3 2; fill-opacity: 0.1 }`;

/** Floats beside the canvas without covering it, so every change is seen at once. */
const AppearanceDialog = ({ style, figures, onChange, onApplyAll, onClose }: Props) => {
    const { errors } = parseAppearance(style.css);

    useEffect(() => {
        const escape = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
        window.addEventListener('keydown', escape);
        return () => window.removeEventListener('keydown', escape);
    }, [onClose]);

    return (
        <div className="appearance" role="dialog" aria-label="Appearance">
            <div className="section-head">
                <h2>Appearance of marks</h2>
                <button className="icon" aria-label="Close appearance" onClick={onClose}><X size={15} /></button>
            </div>
            <div className="buttons">
                {(Object.keys(presets) as (keyof typeof presets)[]).map(name => (
                    <button key={name} aria-pressed={style.css === presets[name]} onClick={() => onChange({ css: presets[name] })}>
                        {name}
                    </button>
                ))}
            </div>
            <NumberField label="Line width (pt)" value={style.lineWidthPt} min={0.25} max={8} step={0.25}
                onChange={lineWidthPt => onChange({ lineWidthPt }, 'line')} />

            <label className="field-label" htmlFor="appearance-css">Style sheet</label>
            <textarea id="appearance-css" rows={10} spellCheck={false} placeholder={example} value={style.css}
                onChange={event => onChange({ css: event.target.value.slice(0, 5000) }, 'css')} />
            {errors.length > 0 && (
                <ul className="issues">{errors.map(error => <li key={error}>{error}</li>)}</ul>
            )}
            <details>
                <summary>Selectors and properties</summary>
                <p className="hint">
                    CSS syntax, limited to what every export format can draw. Lengths in pt (default) or mm.
                    <code> *</code> means everything it applies to. Privacy masks cannot be styled.
                </p>
                <dl>
                    {selectors.map(name => (
                        <div key={name}><dt><code>{name}</code></dt><dd>{allowed[name].join(', ')}</dd></div>
                    ))}
                </dl>
                <p className="hint">head-style: filled | open · head-angle in degrees · opacity 0–1 · colours as #rrggbb · dash: 3 2</p>
            </details>
            <div className="buttons">
                {figures > 1 && <button onClick={onApplyAll}>Apply to all figures</button>}
                <button onClick={() => savePreferences({ css: style.css, lineWidthPt: style.lineWidthPt })}>
                    Use for new projects
                </button>
            </div>
        </div>
    );
};

export default AppearanceDialog;
