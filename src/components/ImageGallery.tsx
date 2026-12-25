import { useCallback, useMemo, useRef, useState, type ChangeEvent } from 'react';
import './ImageGallery.css';
import logo from '../assets/logo.png';
import { defaultLayoutSettings } from '../constants/defaultSettings';
import useCleanupObjectUrls from '../hooks/useCleanupObjectUrls';
import type { GalleryImage, LayoutSettings, LayoutType, Scene, UpdateSettings } from '../types';
import { parseConfig, serializeConfig } from '../utils/configUtils';
import { downloadBlob } from '../utils/downloadBlob';
import { exportScene } from '../utils/exportImage';
import { readImages } from '../utils/imageProcessor';
import { reorderByIds, sortImages } from '../utils/sortUtils';
import ExportPanel from './ExportPanel';
import LabelSettingsPanel from './LabelSettingsPanel';
import MainControls, { type Tab } from './MainControls';
import PackeryDisplay from './PackeryDisplay';
import PackeryLayoutSettingsPanel from './PackeryLayoutSettingsPanel';
import RowDisplay from './RowDisplay';
import RowLayoutSettingsPanel from './RowLayoutSettingsPanel';
import SortingPanel from './SortingPanel';

const ImageGallery = () => {
    const [images, setImages] = useState<GalleryImage[]>([]);
    const [settings, setSettings] = useState<LayoutSettings>(defaultLayoutSettings);
    const [layoutType, setLayoutType] = useState<LayoutType>('row');
    const [activeTab, setActiveTab] = useState<Tab>('layout');
    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const sceneRef = useRef<(() => Scene) | null>(null);

    useCleanupObjectUrls(images);
    const orderedImages = useMemo(() => sortImages(images, settings.sorting), [images, settings.sorting]);

    const updateSettings = useCallback<UpdateSettings>(patch => setSettings(prev => ({ ...prev, ...patch })), []);

    const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
        const input = event.target;
        const files = Array.from(input.files ?? []);
        if (files.length === 0) return;
        setIsLoading(true);
        const { images: added, rejected } = await readImages(files);
        setImages(prev => [...prev, ...added]);
        setIsLoading(false);
        input.value = '';
        if (rejected.length > 0) alert(`Could not read as images, skipped: ${rejected.join(', ')}`);
    };

    const updateLabel = (id: number, label: string) =>
        setImages(prev => prev.map(image => (image.id === id ? { ...image, label } : image)));

    const removeImage = (id: number) => {
        const removed = images.find(image => image.id === id);
        if (removed) URL.revokeObjectURL(removed.src);
        setImages(prev => prev.filter(image => image.id !== id));
    };

    const clearImages = () => {
        images.forEach(image => URL.revokeObjectURL(image.src));
        setImages([]);
    };

    // A manual order replaces automatic sorting, otherwise it would be undone at once.
    const reorder = (ids: number[]) => {
        setImages(reorderByIds(orderedImages, ids));
        setSettings(prev => ({ ...prev, sorting: { ...prev.sorting, type: 'none' } }));
    };

    const saveConfiguration = () => {
        const blob = new Blob([serializeConfig(settings, layoutType)], { type: 'application/json' });
        downloadBlob(blob, `gallery-config-${Date.now()}.json`);
    };

    const loadConfiguration = async (file: File) => {
        try {
            const config = parseConfig(await file.text());
            setSettings(config.settings);
            setLayoutType(config.layoutType);
        } catch (error) {
            alert((error as Error).message);
        }
    };

    const saveImage = async () => {
        const scene = sceneRef.current?.();
        if (!scene || scene.items.length === 0) return;
        setIsSaving(true);
        try {
            await exportScene(scene, settings);
        } catch (error) {
            alert(`Could not save the figure: ${(error as Error).message}`);
        } finally {
            setIsSaving(false);
        }
    };

    const displayProps = {
        images: orderedImages,
        settings,
        sceneRef,
        onSelectImages: () => fileInputRef.current?.click(),
        onLabelChange: updateLabel,
        onRemove: removeImage,
    };
    const panelProps = { settings, onChange: updateSettings };

    return (
        <div className="app-container">
            <header className="app-header">
                <div className="logo-container">
                    <img src={logo} alt="TileFlow Logo" className="app-logo" />
                    <h1 className="app-title">TileFlow</h1>
                </div>
            </header>

            <main className="main-content">
                <div className="sidebar">
                    <div className="layout-type-selector">
                        <span className="settings-label">Layout Type:</span>
                        <div className="radio-group">
                            {(['row', 'packery'] as const).map(type => (
                                <label key={type} className="radio-label">
                                    <input
                                        type="radio"
                                        name="layoutType"
                                        value={type}
                                        checked={layoutType === type}
                                        onChange={() => setLayoutType(type)}
                                    />
                                    {type === 'row' ? 'Row' : 'Packery'}
                                </label>
                            ))}
                        </div>
                    </div>

                    <MainControls
                        fileInputRef={fileInputRef}
                        onImageUpload={handleUpload}
                        onClear={clearImages}
                        onSaveConfiguration={saveConfiguration}
                        onLoadConfiguration={loadConfiguration}
                        activeTab={activeTab}
                        onTabChange={setActiveTab}
                        isLoading={isLoading}
                        hasImages={images.length > 0}
                    />

                    {activeTab === 'layout' && layoutType === 'row' && <RowLayoutSettingsPanel {...panelProps} />}
                    {activeTab === 'layout' && layoutType === 'packery' && <PackeryLayoutSettingsPanel {...panelProps} />}
                    {activeTab === 'labels' && <LabelSettingsPanel {...panelProps} />}
                    {activeTab === 'sorting' && <SortingPanel {...panelProps} />}
                    {activeTab === 'export' && (
                        <ExportPanel {...panelProps} isSaving={isSaving} hasImages={images.length > 0} onSave={saveImage} />
                    )}

                    {(isLoading || isSaving) && (
                        <div className="loading-overlay">
                            <div className="spinner"></div>
                            <div className="loading-text">{isLoading ? 'Processing images...' : 'Generating image...'}</div>
                        </div>
                    )}
                </div>

                {layoutType === 'row'
                    ? <RowDisplay {...displayProps} />
                    : <PackeryDisplay {...displayProps} onReorder={reorder} />}
            </main>
        </div>
    );
};

export default ImageGallery;
