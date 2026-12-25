import type { SortDirection, SortType } from '../types';
import type { PanelProps } from './panelProps';

const SortingPanel = ({ settings, onChange }: PanelProps) => (
    <div className="panel-content">
        <div className="setting-group">
            <label className="setting-label" htmlFor="sortType">Sort By:</label>
            <select
                id="sortType"
                value={settings.sorting.type}
                onChange={e => onChange({ sorting: { ...settings.sorting, type: e.target.value as SortType } })}
                className="select-input"
            >
                <option value="label">Label Name</option>
                <option value="filename">File Name</option>
                <option value="size">Image Size</option>
                <option value="none">No Sorting</option>
            </select>
        </div>

        <div className="setting-group">
            <label className="setting-label" htmlFor="sortDirection">Direction:</label>
            <select
                id="sortDirection"
                value={settings.sorting.direction}
                onChange={e => onChange({ sorting: { ...settings.sorting, direction: e.target.value as SortDirection } })}
                className="select-input"
            >
                <option value="asc">Ascending (A-Z)</option>
                <option value="desc">Descending (Z-A)</option>
            </select>
        </div>

        <div className="sorting-info">
            <p className="info-text"><strong>Label Name:</strong> Sort alphabetically by the label text shown on each image</p>
            <p className="info-text"><strong>File Name:</strong> Sort alphabetically by the original filename</p>
            <p className="info-text"><strong>Image Size:</strong> Sort by the image dimensions (width × height)</p>
            <p className="info-text"><strong>No Sorting:</strong> Keep upload order, or the order set by dragging</p>
        </div>
    </div>
);

export default SortingPanel;
