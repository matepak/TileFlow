import type { LastRowBehavior } from '../types';
import type { PanelProps } from './panelProps';

const RowLayoutSettingsPanel = ({ settings, onChange }: PanelProps) => (
    <div className="settings-panel layout-settings">
        <h3 className="panel-title">Layout Settings</h3>

        <div className="settings-group">
            <label className="settings-label" htmlFor="rowHeight">Row Height (px):</label>
            <input
                id="rowHeight"
                type="range"
                min="50"
                max="500"
                value={settings.rowHeight}
                onChange={e => onChange({ rowHeight: Number(e.target.value) })}
                className="slider-input"
            />
            <span className="value-display">{settings.rowHeight}px</span>
        </div>

        <div className="settings-group">
            <div className="checkbox-wrapper">
                <input
                    id="forceImagesPerRow"
                    type="checkbox"
                    checked={settings.forceImagesPerRow.enabled}
                    onChange={e => onChange({ forceImagesPerRow: { ...settings.forceImagesPerRow, enabled: e.target.checked } })}
                    className="checkbox-input"
                />
                <label className="settings-label checkbox-label" htmlFor="forceImagesPerRow">Fixed images per row</label>
            </div>
            {settings.forceImagesPerRow.enabled && (
                <div className="sub-setting">
                    <label className="settings-label" htmlFor="imagesPerRow">Images per row:</label>
                    <input
                        id="imagesPerRow"
                        type="range"
                        min="1"
                        max="10"
                        value={settings.forceImagesPerRow.count}
                        onChange={e => onChange({ forceImagesPerRow: { ...settings.forceImagesPerRow, count: Number(e.target.value) } })}
                        className="slider-input"
                    />
                    <span className="value-display">{settings.forceImagesPerRow.count}</span>
                </div>
            )}
        </div>

        <div className="settings-group">
            <label className="settings-label" htmlFor="imageSpacing">Spacing Between Images and Rows (px):</label>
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
            <label className="settings-label" htmlFor="lastRowBehavior">Last Row Behavior:</label>
            <select
                id="lastRowBehavior"
                value={settings.lastRowBehavior}
                onChange={e => onChange({ lastRowBehavior: e.target.value as LastRowBehavior })}
                className="select-input"
            >
                <option value="justify">Justify</option>
                <option value="left">Left Align</option>
                <option value="fill">Fill Width</option>
            </select>
        </div>

        <div className="settings-group">
            <div className="checkbox-wrapper">
                <input
                    id="preventUpscaling"
                    type="checkbox"
                    checked={settings.preventUpscaling}
                    onChange={e => onChange({ preventUpscaling: e.target.checked })}
                    className="checkbox-input"
                />
                <label className="settings-label checkbox-label" htmlFor="preventUpscaling">Prevent image upscaling</label>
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
            <span className="value-display">{settings.backgroundColor}</span>
        </div>
    </div>
);

export default RowLayoutSettingsPanel;
