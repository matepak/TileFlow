import { useState } from 'react';
import {
    colorHex, colors, convert, scaleBarDefault, units,
    type Annotation, type Calibration, type Inset, type ScaleBar, type Unit,
} from '../figure/annotations';
import { corners, type Panel, type Rect } from '../figure/types';
import ColorField from './ColorField';
import { NumberField, RangeField, SelectField } from './controls';

const unitNames = Object.keys(units) as Unit[];
/** Palette colours are stored by name, which the legend uses. */
const stored = (color: string) => Object.entries(colors).find(([, hex]) => hex === color)?.[0] ?? color;

export const MarkSettings = ({ marks, selected, onSelect, onChange, onDelete }: {
    marks: Annotation[];
    selected: string | null;
    onSelect: (id: string) => void;
    onChange: (id: string, patch: Partial<Annotation>, key: string) => void;
    onDelete: (id: string) => void;
}) => {
    const mark = marks.find(m => m.id === selected);
    if (marks.length === 0) return null;
    return (
        <section>
            <h2>Annotations</h2>
            <div className="buttons">
                {marks.map(m => (
                    <button key={m.id} aria-pressed={m.id === selected} onClick={() => onSelect(m.id)}>
                        {m.type === 'text' ? `text ${m.text}` : m.type}
                    </button>
                ))}
            </div>
            {mark && (
                <>
                    {mark.type === 'text' && (
                        <div className="field">
                            <label htmlFor="mark-text">Text</label>
                            <input id="mark-text" type="text" value={mark.text ?? ''}
                                onChange={e => onChange(mark.id, { text: e.target.value }, 'text')} />
                        </div>
                    )}
                    {mark.type !== 'north' && (
                        <div className="field">
                            <label htmlFor="mark-meaning">Meaning</label>
                            <input id="mark-meaning" type="text" value={mark.meaning} placeholder="gills"
                                onChange={e => onChange(mark.id, { meaning: e.target.value }, 'meaning')} />
                        </div>
                    )}
                    <ColorField label="Colour" value={colorHex(mark.color)}
                        onChange={color => onChange(mark.id, { color: stored(color) }, 'color')} />
                    {mark.type === 'text' && (
                        <>
                            <div className="field">
                                <label htmlFor="mark-background">Text background</label>
                                <input id="mark-background" type="checkbox" checked={!!mark.background}
                                    onChange={e => onChange(mark.id,
                                        { background: e.target.checked ? '#000000b3' : undefined }, 'background')} />
                            </div>
                            {mark.background && (
                                <ColorField label="Background colour" value={mark.background}
                                    onChange={background => onChange(mark.id, { background }, 'background')} />
                            )}
                        </>
                    )}
                    <button onClick={() => onDelete(mark.id)}>Delete annotation</button>
                </>
            )}
        </section>
    );
};

const CalibrationForm = ({ label, unitLabel, button, onSubmit }: {
    label: string; unitLabel: string; button: string; onSubmit: (value: number, unit: Unit) => void;
}) => {
    const [value, setValue] = useState('');
    const [unit, setUnit] = useState<Unit>('mm');
    const id = `calibration-${button}`;
    return (
        <>
            <div className="field">
                <label htmlFor={id}>{label}</label>
                <input id={id} type="number" min="0" step="any" value={value} onChange={e => setValue(e.target.value)} />
            </div>
            <SelectField label={unitLabel} value={unit} options={unitNames} onChange={setUnit} />
            <button disabled={!(Number(value) > 0)} onClick={() => { onSubmit(Number(value), unit); setValue(''); }}>
                {button}
            </button>
        </>
    );
};

export const ImageTools = ({ panel, source, barCorner, calibration, drawnLine, masks, onCalibrate, onPanel, onClearMasks }: {
    panel: Panel;
    source: Rect;
    /** Where a new scale bar goes. */
    barCorner: ScaleBar['corner'];
    calibration?: Calibration;
    /** Length in source pixels of the last line drawn with the calibrate tool. */
    drawnLine: number | null;
    masks: number;
    onCalibrate: (calibration: Calibration) => void;
    onPanel: (patch: Partial<Panel>, key?: string) => void;
    onClearMasks: () => void;
}) => {
    const { scaleBar, inset } = panel;
    const bar = (patch: Partial<ScaleBar>) => onPanel({ scaleBar: { ...scaleBar!, ...patch } }, 'bar');
    const view = (patch: Partial<Inset>) => onPanel({ inset: { ...inset!, ...patch } }, 'inset');

    return (
        <section>
            <h2>Scale, inset, masks</h2>
            <p className="hint">
                {calibration
                    ? `1 px = ${Number(calibration.unitPerPx.toPrecision(3))} ${calibration.unit}`
                    : 'Not calibrated: draw a known length with Calibrate, or enter the pixel size.'}
            </p>
            {drawnLine
                ? <CalibrationForm label="Length of the drawn line" unitLabel="Unit of the line" button="Set calibration"
                    onSubmit={(length, unit) => onCalibrate({ unitPerPx: length / drawnLine, unit })} />
                : <CalibrationForm label="Pixel size" unitLabel="Pixel unit" button="Set pixel size"
                    onSubmit={(unitPerPx, unit) => onCalibrate({ unitPerPx, unit })} />}

            {scaleBar && calibration ? (
                <>
                    <NumberField label="Bar length" value={scaleBar.length} min={0.0001} max={1_000_000} step={0.0001}
                        onChange={length => bar({ length })} />
                    <SelectField label="Bar unit" value={scaleBar.unit} options={unitNames}
                        onChange={unit => bar({ unit, length: Number(convert(scaleBar.length, scaleBar.unit, unit).toPrecision(3)) })} />
                    <SelectField label="Bar corner" value={scaleBar.corner} options={corners} onChange={corner => bar({ corner })} />
                    <ColorField label="Bar colour" value={colorHex(scaleBar.color ?? '#ffffff')} onChange={color => bar({ color })} />
                    <button onClick={() => onPanel({ scaleBar: undefined })}>Remove scale bar</button>
                </>
            ) : (
                <button disabled={!calibration}
                    onClick={() => onPanel({ scaleBar: { ...scaleBarDefault(source.width, calibration!), corner: barCorner } })}>
                    Add scale bar
                </button>
            )}

            {inset && (
                <>
                    <RangeField label="Inset size" value={inset.size} min={0.2} max={0.6} step={0.05} onChange={size => view({ size })} />
                    <SelectField label="Inset corner" value={inset.corner} options={corners} onChange={corner => view({ corner })} />
                    <ColorField label="Inset frame" value={colorHex(inset.color ?? '#ffffff')} onChange={color => view({ color })} />
                    <button onClick={() => onPanel({ inset: undefined })}>Remove inset</button>
                </>
            )}
            {masks > 0 && <button onClick={onClearMasks}>Remove {masks} mask(s) from this image</button>}
        </section>
    );
};
