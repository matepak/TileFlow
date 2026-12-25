import { useState } from 'react';
import { builtInProfiles, fieldKinds, isFieldKey, parseProfile, type Field, type Profile } from '../figure/profile';
import { letterStyles, newId } from '../figure/types';
import { NumberField, SelectField } from './controls';

const newKey = (label: string, taken: string[]): string => {
    const words = label.match(/[A-Za-z0-9]+/g) ?? [];
    const base = words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w.toLowerCase())).join('');
    const stem = isFieldKey(base) ? base : 'field';
    let key = stem;
    for (let n = 2; taken.includes(key); n++) key = `${stem}${n}`;
    return key;
};

interface Props {
    profile: Profile;
    onApply: (profile: Profile) => void;
    onClose: () => void;
}

// Fields added here have no key until the profile is applied.
const ProfileEditor = ({ profile, onApply, onClose }: Props) => {
    const [draft, setDraft] = useState(profile);
    const [error, setError] = useState('');
    const patch = (change: Partial<Profile>) => setDraft(current => ({ ...current, ...change }));
    const patchField = (index: number, change: Partial<Field>) =>
        patch({ fields: draft.fields.map((f, i) => (i === index ? { ...f, ...change } : f)) });

    const apply = () => {
        const taken = draft.fields.map(f => f.key);
        const fields = draft.fields.map(f => {
            if (f.key) return f;
            const key = newKey(f.label, taken);
            taken.push(key);
            return { ...f, key };
        });
        const builtIn = builtInProfiles.find(p => p.id === draft.id);
        try {
            onApply(parseProfile({
                ...draft,
                fields,
                // Built-ins stay as they are; an edited copy gets its own identity.
                id: builtIn ? newId() : draft.id,
                name: builtIn && draft.name === builtIn.name ? `${draft.name}, edited` : draft.name,
            }));
        } catch {
            setError('Check that every field has a unique label and the numbers are in range.');
        }
    };

    return (
        <div className="overlay">
            <div className="dialog" role="dialog" aria-label="Profile">
                <h2>Edit profile</h2>
                <div className="field">
                    <label htmlFor="profile-name">Profile name</label>
                    <input id="profile-name" type="text" value={draft.name} onChange={e => patch({ name: e.target.value })} />
                </div>
                <NumberField label="Profile width (mm)" value={draft.style.widthMm} min={20} max={500}
                    onChange={widthMm => patch({ style: { ...draft.style, widthMm } })} />
                <NumberField label="Profile DPI" value={draft.style.dpi} min={72} max={1200}
                    onChange={dpi => patch({ style: { ...draft.style, dpi } })} />
                <SelectField label="Profile letters" value={draft.style.letterStyle} options={letterStyles}
                    onChange={letterStyle => patch({ style: { ...draft.style, letterStyle } })} />
                <NumberField label="Profile letter size (pt)" value={draft.style.letterSizePt} min={5} max={36}
                    onChange={letterSizePt => patch({ style: { ...draft.style, letterSizePt } })} />
                <NumberField label="Title word limit (0 = none)" value={draft.limits.titleWords} min={0} max={1000}
                    onChange={titleWords => patch({ limits: { ...draft.limits, titleWords } })} />
                <NumberField label="Legend word limit (0 = none)" value={draft.limits.legendWords} min={0} max={5000}
                    onChange={legendWords => patch({ limits: { ...draft.limits, legendWords } })} />

                {([['maxHeightMm', 'Maximum height (mm, 0 = none)', 1000], ['minDpi', 'Minimum image DPI (0 = none)', 2400],
                    ['minTextPt', 'Minimum text size (pt, 0 = none)', 36]] as const).map(([key, label, max]) => (
                    <NumberField key={key} label={label} value={draft.limits[key]} min={0} max={max}
                        onChange={value => patch({ limits: { ...draft.limits, [key]: value } })} />
                ))}
                <label>
                    <input type="checkbox" checked={draft.requireScale}
                        onChange={e => patch({ requireScale: e.target.checked })} />
                    Every panel needs a scale bar
                </label>

                <h2>Fields</h2>
                {draft.fields.map((field, index) => (
                    <div className="field-row" key={index}>
                        <input type="text" aria-label="Field label" value={field.label}
                            onChange={e => patchField(index, { label: e.target.value })} />
                        <select aria-label="Field type" value={field.kind}
                            onChange={e => patchField(index, { kind: e.target.value as Field['kind'] })}>
                            {fieldKinds.map(kind => <option key={kind}>{kind}</option>)}
                        </select>
                        <label>
                            <input type="checkbox" checked={field.required}
                                onChange={e => patchField(index, { required: e.target.checked })} />
                            required
                        </label>
                        <code>{field.key && `{${field.key}}`}</code>
                        <button onClick={() => patch({ fields: draft.fields.filter((_, i) => i !== index) })}>Remove</button>
                    </div>
                ))}
                <button onClick={() => patch({ fields: [...draft.fields, { key: '', label: 'New field', kind: 'text', required: false }] })}>
                    Add field
                </button>

                <h2>Caption</h2>
                <label htmlFor="template">Text for each panel</label>
                <textarea id="template" rows={3} value={draft.caption.panel}
                    onChange={e => patch({ caption: { ...draft.caption, panel: e.target.value } })} />
                <p className="hint">{'{key} inserts a field, [ ] hides a part whose field is empty, *text* is italic.'}</p>
                <div className="field">
                    <label htmlFor="credit-label">Credit heading</label>
                    <input id="credit-label" type="text" value={draft.caption.creditLabel}
                        onChange={e => patch({ caption: { ...draft.caption, creditLabel: e.target.value } })} />
                </div>

                {error && <p role="alert">{error}</p>}
                <div className="buttons">
                    <button onClick={apply}>Apply profile</button>
                    <button onClick={onClose}>Cancel</button>
                </div>
            </div>
        </div>
    );
};

export default ProfileEditor;
