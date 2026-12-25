import { useState } from 'react';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import type { ScenePanel } from '../figure/compose';
import type { Assets, Figure } from '../figure/types';
import { FileButton } from './controls';

interface Props {
    figures: Figure[];
    figure: Figure;
    panels: ScenePanel[];
    assets: Assets;
    urls: Record<string, string>;
    selected: string | null;
    annotation: string | null;
    onFigure: (id: string) => void;
    onNewFigure: () => void;
    onDeleteFigure: () => void;
    onSelect: (panelId: string, annotationId?: string) => void;
    onImages: (files: File[]) => void;
    onUseAsset: (assetId: string) => void;
}

const LeftPanel = (props: Props) => {
    const [view, setView] = useState<'File' | 'Assets'>('File');
    const { figure, panels, assets } = props;

    return (
        <>
            <div className="segmented" role="tablist" aria-label="Sidebar">
                {(['File', 'Assets'] as const).map(name => (
                    <button key={name} role="tab" aria-selected={view === name} onClick={() => setView(name)}>{name}</button>
                ))}
            </div>
            <div className="section-head">
                <h2>Images</h2>
                <FileButton label="Add images" accept="image/*,.tif,.tiff" multiple onFiles={props.onImages} iconOnly>
                    <ImagePlus size={15} />
                </FileButton>
            </div>

            {view === 'File' ? (
                <>
                    <section>
                        <div className="section-head">
                            <h2>Figures</h2>
                            <button className="icon" aria-label="New figure" title="New figure" onClick={props.onNewFigure}>
                                <Plus size={15} />
                            </button>
                        </div>
                        <div className="list" role="tablist" aria-label="Figures">
                            {props.figures.map(f => (
                                <div key={f.id} className={`row ${f.id === figure.id ? 'active' : ''}`}>
                                    <button role="tab" aria-selected={f.id === figure.id} onClick={() => props.onFigure(f.id)}>
                                        {f.name}
                                    </button>
                                    {f.id === figure.id && props.figures.length > 1 && (
                                        <button className="icon" aria-label="Delete figure" onClick={props.onDeleteFigure}>
                                            <Trash2 size={13} />
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    </section>
                    <section className="layers">
                        <div className="section-head"><h2>Layers</h2></div>
                        <ul className="list">
                            {panels.map((panel, index) => {
                                const { annotations = [], inset, scaleBar } = figure.panels[panel.id];
                                const name = assets[panel.assetId]?.name ?? '';
                                return (
                                    <li key={panel.id}>
                                        <button className={`layer ${props.selected === panel.id && !props.annotation ? 'active' : ''}`}
                                            onClick={() => props.onSelect(panel.id)}>
                                            <b>{panel.letter?.text ?? index + 1}</b> {name}
                                        </button>
                                        {annotations.map(mark => (
                                            <button key={mark.id}
                                                className={`layer child ${props.annotation === mark.id ? 'active' : ''}`}
                                                onClick={() => props.onSelect(panel.id, mark.id)}>
                                                {mark.type === 'text' ? `“${mark.text ?? ''}”` : mark.type}
                                                {mark.meaning && ` · ${mark.meaning}`}
                                            </button>
                                        ))}
                                        {scaleBar && <span className="layer child">scale bar {scaleBar.length} {scaleBar.unit}</span>}
                                        {inset && <span className="layer child">inset</span>}
                                    </li>
                                );
                            })}
                        </ul>
                        {panels.length === 0 && <p className="hint pad">No panels yet.</p>}
                    </section>
                </>
            ) : (
                <section>
                    <div className="assets">
                        {Object.values(assets).map(asset => (
                            <button key={asset.id} aria-label={`Add ${asset.name} to figure`} title={`Add ${asset.name} as a panel`}
                                onClick={() => props.onUseAsset(asset.id)}>
                                <img src={props.urls[asset.id]} alt="" />
                                <span>{asset.name}</span>
                            </button>
                        ))}
                    </div>
                    {Object.keys(assets).length === 0 && <p className="hint pad">Images you add appear here.</p>}
                </section>
            )}
        </>
    );
};

export default LeftPanel;
