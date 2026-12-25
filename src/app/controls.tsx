import { useId } from 'react';

export const NumberField = ({ label, value, min, max, step = 1, onChange }: {
    label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void;
}) => {
    const id = useId();
    return (
        <div className="field">
            <label htmlFor={id}>{label}</label>
            <input
                id={id}
                type="number"
                min={min}
                max={max}
                step={step}
                // Uncontrolled while typing, so a half-typed number is not overwritten.
                key={value}
                defaultValue={value}
                onChange={event => {
                    const next = Number(event.target.value);
                    if (event.target.value !== '' && next >= min && next <= max) onChange(next);
                }}
            />
        </div>
    );
};

export const SelectField = <T extends string>({ label, value, options, onChange }: {
    label: string; value: T; options: readonly T[]; onChange: (value: T) => void;
}) => {
    const id = useId();
    return (
        <div className="field">
            <label htmlFor={id}>{label}</label>
            <select id={id} value={value} onChange={event => onChange(event.target.value as T)}>
                {options.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
        </div>
    );
};

export const RangeField = ({ label, value, min, max, step, onChange }: {
    label: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void;
}) => {
    const id = useId();
    return (
        <div className="field">
            <label htmlFor={id}>{label}</label>
            <input id={id} type="range" min={min} max={max} step={step} value={value}
                onChange={event => onChange(Number(event.target.value))} />
        </div>
    );
};

export const FileButton = ({ label, accept, multiple, onFiles, children, iconOnly }: {
    label: string; accept: string; multiple?: boolean; onFiles: (files: File[]) => void;
    /** An icon shown before the label, or instead of it. */
    children?: React.ReactNode; iconOnly?: boolean;
}) => (
    <label className={iconOnly ? 'button icon' : 'button'} title={label}>
        {children}
        {!iconOnly && label}
        <input
            type="file"
            className="visually-hidden"
            aria-label={label}
            accept={accept}
            multiple={multiple}
            onChange={event => {
                const files = Array.from(event.target.files ?? []);
                if (files.length > 0) onFiles(files);
                event.target.value = '';
            }}
        />
    </label>
);
