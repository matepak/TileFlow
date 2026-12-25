import { useEffect, useMemo, useReducer, useState } from 'react';
import logo from '../assets/logo.png';
import { checkFigure } from '../figure/caption';
import { composeFigure } from '../figure/compose';
import { historyReducer, initHistory } from '../figure/history';
import { addPanels, applyTemplate, movePanel, removePanel } from '../figure/model';
import { readProjectFile, writeProjectFile } from '../figure/projectFile';
import type { Profile } from '../figure/profile';
import { loadStored, storeProject } from '../figure/storage';
import { createFigure, createProject, type Assets, type Figure } from '../figure/types';
import { downloadBlob } from '../utils/downloadBlob';
import './app.css';
import CaptionPanel from './CaptionPanel';
import { FileButton } from './controls';
import FigureView from './FigureView';
import ImageDetails from './ImageDetails';
import { measureText } from './measureText';
import ProfileSettings from './ProfileSettings';
import { readImages } from './readImages';
import { renderPng } from './renderPng';
import { PanelSettings, StyleSettings, TemplateSettings } from './Settings';
import useAssetUrls from './useAssetUrls';

type SaveState = 'loading' | 'saving' | 'saved' | 'failed' | 'unavailable';

const saveMessages: Record<SaveState, string> = {
    loading: 'Loading…',
    saving: 'Saving…',
    saved: 'Saved in this browser',
    failed: 'Autosave failed: save the project to a file',
    unavailable: 'Stored work could not be read; autosave is off',
};

const App = () => {
    const [history, dispatch] = useReducer(historyReducer, undefined, () => initHistory(createProject()));
    const [assets, setAssets] = useState<Assets>({});
    const [figureId, setFigureId] = useState<string | null>(null);
    const [selected, setSelected] = useState<string | null>(null);
    const [saveState, setSaveState] = useState<SaveState>('loading');
    const [restored, setRestored] = useState(false);
    const [busy, setBusy] = useState(false);
    const urls = useAssetUrls(assets);

    const project = history.present;
    const figure = project.figures.find(f => f.id === figureId) ?? project.figures[0];
    const ready = Object.values(figure.panels).every(panel => urls[panel.assetId]);
    const scene = useMemo(() => composeFigure(figure, assets, measureText), [figure, assets]);
    const selectedPanel = scene?.panels.find(panel => panel.id === selected);
    // Lettering order, shared by the figure, the caption and the warnings.
    const order = scene?.panels.map(panel => panel.id);

    useEffect(() => {
        loadStored().then(
            stored => {
                if (stored) {
                    setAssets(stored.assets);
                    dispatch({ type: 'load', project: stored.project });
                }
                setRestored(true);
                setSaveState('saved');
            },
            // Saving now could overwrite work that only failed to load.
            () => setSaveState('unavailable')
        );
    }, []);

    useEffect(() => {
        if (!restored) return;
        setSaveState('saving');
        const timer = setTimeout(() => {
            storeProject(project, assets).then(() => setSaveState('saved'), () => setSaveState('failed'));
        }, 300);
        return () => clearTimeout(timer);
    }, [restored, project, assets]);

    useEffect(() => {
        const handleKey = (event: KeyboardEvent) => {
            if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z') return;
            if ((event.target as HTMLElement).matches('input[type=text], input[type=number], textarea')) return;
            event.preventDefault();
            dispatch({ type: event.shiftKey ? 'redo' : 'undo' });
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, []);

    const change = (update: (current: Figure) => Figure, key?: string) => {
        const id = figure.id;
        dispatch({
            type: 'change',
            key: key && `${id}:${key}`,
            update: p => ({ ...p, figures: p.figures.map(f => (f.id === id ? update(f) : f)) }),
        });
    };

    // Choosing a profile restyles every figure in one undoable step.
    const applyProfile = (profile: Profile) => dispatch({
        type: 'change',
        update: p => ({ ...p, profile, figures: p.figures.map(f => ({ ...f, style: { ...f.style, ...profile.style } })) }),
    });

    const handleImages = async (files: File[]) => {
        setBusy(true);
        const { assets: added, rejected } = await readImages(files);
        setAssets(current => ({ ...current, ...Object.fromEntries(added.map(a => [a.id, a])) }));
        change(f => addPanels(f, added.map(a => a.id)));
        setBusy(false);
        if (rejected.length > 0) alert(`Could not read as images, skipped: ${rejected.join(', ')}`);
    };

    const addFigure = () => {
        const next = createFigure(`Fig. ${project.figures.length + 1}`, figure.style);
        dispatch({ type: 'change', update: p => ({ ...p, figures: [...p.figures, next] }) });
        setFigureId(next.id);
    };

    const deleteFigure = () => {
        dispatch({ type: 'change', update: p => ({ ...p, figures: p.figures.filter(f => f.id !== figure.id) }) });
        setFigureId(null);
    };

    const openProject = async ([file]: File[]) => {
        try {
            const opened = await readProjectFile(file);
            setAssets(current => ({ ...current, ...opened.assets }));
            // An ordinary change, so opening a file can be undone.
            dispatch({ type: 'change', update: () => opened.project });
            setFigureId(null);
        } catch (error) {
            alert((error as Error).message);
        }
    };

    const saveProject = async () => {
        try {
            downloadBlob(await writeProjectFile(project, assets), 'figures.tileflow');
        } catch (error) {
            alert(`Could not save the project: ${(error as Error).message}`);
        }
    };

    const exportPng = async () => {
        if (!scene) return;
        const consent = checkFigure(figure, project.profile, project.metadata, order).filter(issue => issue.kind === 'consent');
        if (consent.length > 0
            && !confirm(`${consent.map(issue => issue.message).join('\n')}\n\nExport anyway?`)) return;
        setBusy(true);
        try {
            const name = figure.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'figure';
            downloadBlob(await renderPng(scene, figure.style, urls), `${name}-${figure.style.widthMm}mm-${figure.style.dpi}dpi.png`);
        } catch (error) {
            alert(`Could not export the figure: ${(error as Error).message}`);
        } finally {
            setBusy(false);
        }
    };

    const empty = !figure.layout;

    return (
        <div className="app">
            <header>
                <img src={logo} alt="" />
                <h1>TileFlow</h1>
                <button onClick={() => dispatch({ type: 'undo' })} disabled={history.past.length === 0}>Undo</button>
                <button onClick={() => dispatch({ type: 'redo' })} disabled={history.future.length === 0}>Redo</button>
                <FileButton label="Open project" accept=".tileflow" onFiles={openProject} />
                <button onClick={saveProject}>Save project</button>
                <button onClick={exportPng} disabled={busy || empty || !scene || !ready}>Export PNG</button>
                <span className="save-state">{saveMessages[saveState]}</span>
            </header>

            <nav>
                <div role="tablist" aria-label="Figures">
                    {project.figures.map(f => (
                        <button key={f.id} role="tab" aria-selected={f.id === figure.id} onClick={() => setFigureId(f.id)}>
                            {f.name}
                        </button>
                    ))}
                </div>
                <button onClick={addFigure}>New figure</button>
            </nav>

            <aside>
                <section>
                    <FileButton label="Add images" accept="image/*" multiple onFiles={handleImages} />
                    <div className="field">
                        <label htmlFor="figure-name">Figure name</label>
                        <input id="figure-name" type="text" value={figure.name}
                            onChange={event => change(f => ({ ...f, name: event.target.value }), 'name')} />
                    </div>
                    <button onClick={deleteFigure} disabled={project.figures.length === 1}>Delete figure</button>
                </section>
                {selectedPanel && (
                    <PanelSettings
                        panel={selectedPanel}
                        crop={figure.panels[selectedPanel.id].crop}
                        asset={assets[selectedPanel.assetId]}
                        onRemove={() => change(f => removePanel(f, selectedPanel.id))}
                        onCrop={(patch, key) => change(f => ({
                            ...f,
                            panels: {
                                ...f.panels,
                                [selectedPanel.id]: {
                                    ...f.panels[selectedPanel.id],
                                    crop: { ...f.panels[selectedPanel.id].crop, ...patch },
                                },
                            },
                        }), key)}
                    />
                )}
                {selectedPanel && (
                    <ImageDetails
                        key={selectedPanel.assetId}
                        fields={project.profile.fields}
                        values={project.metadata[selectedPanel.assetId] ?? {}}
                        onChange={(field, value) => {
                            const id = selectedPanel.assetId;
                            dispatch({
                                type: 'change',
                                key: `meta:${id}:${field}`,
                                update: p => ({
                                    ...p,
                                    metadata: { ...p.metadata, [id]: { ...p.metadata[id], [field]: value } },
                                }),
                            });
                        }}
                    />
                )}
                <ProfileSettings profile={project.profile} onUse={applyProfile} />
                <TemplateSettings onApply={template => change(f => applyTemplate(f, template, order))} />
                <StyleSettings style={figure.style}
                    onChange={(patch, key) => change(f => ({ ...f, style: { ...f.style, ...patch } }), key)} />
            </aside>

            <main onClick={event => event.target === event.currentTarget && setSelected(null)}>
                {!scene && (
                    <p role="status" aria-label="Layout problem">
                        The panels do not fit at this width and gap. Reduce the gap or widen the figure.
                    </p>
                )}
                {scene && empty && <p className="empty">Add images to start a figure.</p>}
                {scene && !empty && ready && (
                    <>
                        <FigureView
                            scene={scene}
                            style={figure.style}
                            assets={assets}
                            urls={urls}
                            selected={selected}
                            onSelect={setSelected}
                            onMove={(id, target, zone) => change(f => movePanel(f, id, target, zone))}
                        />
                        <p className="hint">{scene.width} × {Math.round(scene.height)} mm</p>
                    </>
                )}
                <CaptionPanel
                    key={figure.id}
                    figure={figure}
                    order={order}
                    profile={project.profile}
                    metadata={project.metadata}
                    assets={assets}
                    onText={(patch, key) => change(f => ({ ...f, ...patch }), key)}
                    onImport={metadata => dispatch({ type: 'change', update: p => ({ ...p, metadata }) })}
                />
                {busy && <p className="hint">Working…</p>}
            </main>
        </div>
    );
};

export default App;
