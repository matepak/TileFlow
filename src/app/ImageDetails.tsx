import { useState } from 'react';
import type { Field } from '../figure/profile';
import { matchName, type GbifMatch } from './gbif';

interface Props {
    fields: Field[];
    values: Record<string, string>;
    onChange: (key: string, value: string) => void;
}

const consentOptions = { '': 'not recorded', yes: 'given', no: 'refused', 'not-needed': 'not needed' };

const TaxonCheck = ({ name, onAccept }: { name: string; onAccept: (name: string) => void }) => {
    // Tied to the checked text, so editing the field discards an old answer.
    const [answer, setAnswer] = useState<{ name: string; match?: GbifMatch; error?: string } | null>(null);
    const [busy, setBusy] = useState(false);
    const current = answer?.name === name ? answer : null;
    const match = current?.match;

    const check = async () => {
        setBusy(true);
        try {
            setAnswer({ name, match: await matchName(name) });
        } catch {
            setAnswer({ name, error: 'GBIF could not be reached' });
        }
        setBusy(false);
    };

    return (
        <div className="taxon-check">
            <button onClick={check} disabled={busy || !name.trim()}>Check in GBIF</button>
            {current?.error && <p className="hint">{current.error}</p>}
            {match && (match.matchType === 'NONE' || !match.canonicalName
                ? <p className="hint">No match in GBIF</p>
                : (
                    <>
                        <p className="hint">
                            {match.matchType}: {match.scientificName} ({match.status?.toLowerCase()}, {match.kingdom})
                        </p>
                        {match.canonicalName !== name && (
                            <button onClick={() => onAccept(match.canonicalName!)}>Use this name</button>
                        )}
                    </>
                ))}
        </div>
    );
};

const ImageDetails = ({ fields, values, onChange }: Props) => (
    <section>
        <h2>Image details</h2>
        {fields.map(field => {
            const id = `detail-${field.key}`;
            const value = values[field.key] ?? '';
            return (
                <div key={field.key}>
                    <div className="field">
                        <label htmlFor={id}>{field.label}</label>
                        {field.kind === 'consent' ? (
                            <select id={id} value={value in consentOptions ? value : ''}
                                onChange={event => onChange(field.key, event.target.value)}>
                                {Object.entries(consentOptions).map(([key, label]) => (
                                    <option key={key} value={key}>{label}</option>
                                ))}
                            </select>
                        ) : (
                            <input id={id} type="text" value={value}
                                onChange={event => onChange(field.key, event.target.value)} />
                        )}
                    </div>
                    {field.kind === 'taxon' && <TaxonCheck name={value} onAccept={name => onChange(field.key, name)} />}
                </div>
            );
        })}
    </section>
);

export default ImageDetails;
