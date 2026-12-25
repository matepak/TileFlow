import type { PanelProps } from './panelProps';

const widthPresets = [
    { mm: 85, description: '1 column' },
    { mm: 170, description: '2 columns' },
];
const dpiPresets = [
    { dpi: 150, description: 'Draft' },
    { dpi: 300, description: 'Photos' },
    { dpi: 600, description: 'Line art' },
];

interface Props extends PanelProps {
    isSaving: boolean;
    hasImages: boolean;
    onSave: () => void;
}

const ExportPanel = ({ settings, onChange, isSaving, hasImages, onSave }: Props) => {
    const { dpi, widthMm } = settings.export;
    const update = (patch: Partial<typeof settings.export>) => onChange({ export: { ...settings.export, ...patch } });

    return (
        <div className="panel-content">
            <div className="setting-group">
                <h3 className="setting-title">Figure Export</h3>

                <div className="setting-item">
                    <label htmlFor="width-setting">Width (mm): </label>
                    <input
                        id="width-setting"
                        type="number"
                        min="20"
                        max="500"
                        value={widthMm || ''}
                        onChange={e => update({ widthMm: Number(e.target.value) })}
                        className="number-input"
                    />
                </div>
                <div className="dpi-presets">
                    {widthPresets.map(preset => (
                        <button
                            key={preset.mm}
                            className={`preset-button ${widthMm === preset.mm ? 'active' : ''}`}
                            onClick={() => update({ widthMm: preset.mm })}
                        >
                            {preset.mm} mm
                            <span className="preset-description">{preset.description}</span>
                        </button>
                    ))}
                </div>

                <div className="setting-item">
                    <label htmlFor="dpi-setting">DPI Resolution:</label>
                    <input
                        id="dpi-setting"
                        type="range"
                        min="72"
                        max="1200"
                        value={dpi}
                        onChange={e => update({ dpi: Number(e.target.value) })}
                    />
                    <span className="setting-value">{dpi} DPI</span>
                </div>
                <div className="dpi-presets">
                    {dpiPresets.map(preset => (
                        <button
                            key={preset.dpi}
                            className={`preset-button ${dpi === preset.dpi ? 'active' : ''}`}
                            onClick={() => update({ dpi: preset.dpi })}
                        >
                            {preset.dpi} DPI
                            <span className="preset-description">{preset.description}</span>
                        </button>
                    ))}
                </div>

                <div className="export-info">
                    <p className="info-text">
                        Output: {Math.round((widthMm / 25.4) * dpi)} px wide PNG. Check your journal's column widths.
                    </p>
                </div>
            </div>

            <div className="export-button-container">
                <button onClick={onSave} disabled={isSaving || !hasImages || widthMm < 1}>
                    {isSaving ? 'Saving...' : 'Save Image'}
                </button>
            </div>
        </div>
    );
};

export default ExportPanel;
