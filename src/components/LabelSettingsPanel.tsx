import type { LabelSettings } from '../types';
import type { PanelProps } from './panelProps';

const sliders = [
    { key: 'fontSize', label: 'Font Size (px):', min: 8, max: 24, step: 1, unit: 'px' },
    { key: 'padding', label: 'Padding (px):', min: 2, max: 16, step: 1, unit: 'px' },
    { key: 'backgroundOpacity', label: 'Background Opacity:', min: 0, max: 1, step: 0.1, unit: '' },
] as const;

const colors = [
    { key: 'fontColor', label: 'Font Color:' },
    { key: 'backgroundColor', label: 'Background Color:' },
] as const;

const LabelSettingsPanel = ({ settings, onChange }: PanelProps) => {
    const { labels } = settings;
    const update = (patch: Partial<LabelSettings>) => onChange({ labels: { ...labels, ...patch } });

    return (
        <div className="panel-content">
            <div className="setting-group checkbox-group">
                <input
                    type="checkbox"
                    id="enableLabels"
                    checked={labels.enabled}
                    onChange={e => update({ enabled: e.target.checked })}
                    className="checkbox-input"
                />
                <label htmlFor="enableLabels" className="checkbox-label">Show Labels</label>
            </div>

            {sliders.map(({ key, label, min, max, step, unit }) => (
                <div key={key} className="setting-group">
                    <label className="setting-label" htmlFor={key}>{label}</label>
                    <input
                        id={key}
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={labels[key]}
                        onChange={e => update({ [key]: Number(e.target.value) })}
                        disabled={!labels.enabled}
                        className="range-slider"
                    />
                    <span className="setting-value">{labels[key]}{unit}</span>
                </div>
            ))}

            {colors.map(({ key, label }) => (
                <div key={key} className="setting-group">
                    <label className="setting-label" htmlFor={`label-${key}`}>{label}</label>
                    <input
                        id={`label-${key}`}
                        type="color"
                        value={labels[key]}
                        onChange={e => update({ [key]: e.target.value })}
                        disabled={!labels.enabled}
                        className="color-picker"
                    />
                </div>
            ))}
        </div>
    );
};

export default LabelSettingsPanel;
