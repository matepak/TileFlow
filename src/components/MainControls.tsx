import type { ChangeEvent, RefObject } from 'react';
import { useRef } from 'react';

const tabs = ['layout', 'labels', 'sorting', 'export'] as const;
export type Tab = (typeof tabs)[number];

interface Props {
    fileInputRef: RefObject<HTMLInputElement | null>;
    onImageUpload: (event: ChangeEvent<HTMLInputElement>) => void;
    onClear: () => void;
    onSaveConfiguration: () => void;
    onLoadConfiguration: (file: File) => void;
    activeTab: Tab;
    onTabChange: (tab: Tab) => void;
    isLoading: boolean;
    hasImages: boolean;
}

const MainControls = (props: Props) => {
    const configInputRef = useRef<HTMLInputElement>(null);
    return (
        <div className="main-controls">
            <div className="controls-section">
                <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={props.onImageUpload}
                    className="file-input"
                    ref={props.fileInputRef}
                />
                <button
                    onClick={() => props.fileInputRef.current?.click()}
                    className="action-button upload-button"
                    disabled={props.isLoading}
                >
                    {props.isLoading ? 'Processing...' : 'Upload Images'}
                </button>
                <button
                    onClick={props.onClear}
                    className="action-button clear-button"
                    disabled={props.isLoading || !props.hasImages}
                >
                    Clear All
                </button>
            </div>

            <div className="controls-section">
                <button onClick={props.onSaveConfiguration} className="action-button config-button">Save Layout</button>
                <button onClick={() => configInputRef.current?.click()} className="action-button config-button">Load Layout</button>
                <input
                    type="file"
                    accept=".json"
                    className="file-input"
                    ref={configInputRef}
                    onChange={event => {
                        const file = event.target.files?.[0];
                        if (file) props.onLoadConfiguration(file);
                        event.target.value = '';
                    }}
                />
            </div>

            <div className="tab-navigation">
                {tabs.map(tab => (
                    <button
                        key={tab}
                        className={`tab-button ${props.activeTab === tab ? 'active' : ''}`}
                        onClick={() => props.onTabChange(tab)}
                    >
                        {tab[0].toUpperCase() + tab.slice(1)}
                    </button>
                ))}
            </div>
        </div>
    );
};

export default MainControls;
