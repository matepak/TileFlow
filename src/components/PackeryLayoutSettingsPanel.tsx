import type { PanelProps } from './panelProps';

const PackeryLayoutSettingsPanel = ({ settings, onChange }: PanelProps) => (
    <div className="settings-panel layout-settings">
        <h3 className="panel-title">Packery Layout Settings</h3>
        <div className="setting-divider"></div>

        <div className="settings-group">
            <label className="settings-label" htmlFor="imageSpacing">Spacing Between Images (px):</label>
            <input
                id="imageSpacing"
                type="range"
                min="0"
                max="50"
                value={settings.imageSpacing}
                onChange={e => onChange({ imageSpacing: Number(e.target.value) })}
                className="slider-input"
            />
            <span className="value-display">{settings.imageSpacing}px</span>
        </div>

        <div className="settings-group">
            <label className="settings-label" htmlFor="imagesPerRow">Images Per Row:</label>
            <div className="input-group">
                <input
                    id="imagesPerRow"
                    type="number"
                    min="1"
                    max="12"
                    value={settings.forceImagesPerRow.count}
                    onChange={e => onChange({
                        forceImagesPerRow: { ...settings.forceImagesPerRow, count: Math.max(1, Number(e.target.value) || 1) },
                    })}
                    className="number-input"
                />
                <div className="checkbox-wrapper">
                    <input
                        id="forceImagesPerRow"
                        type="checkbox"
                        checked={settings.forceImagesPerRow.enabled}
                        onChange={e => onChange({ forceImagesPerRow: { ...settings.forceImagesPerRow, enabled: e.target.checked } })}
                        className="checkbox-input"
                    />
                    <label className="settings-label checkbox-label" htmlFor="forceImagesPerRow">Force Images Per Row</label>
                </div>
            </div>
        </div>

        <div className="settings-group">
            <label className="settings-label" htmlFor="backgroundColor">Background Color:</label>
            <input
                id="backgroundColor"
                type="color"
                value={settings.backgroundColor}
                onChange={e => onChange({ backgroundColor: e.target.value })}
                className="color-input"
            />
        </div>
    </div>
);

export default PackeryLayoutSettingsPanel;
