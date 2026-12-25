import { isWithin } from './dom';
import { loadPreferences, newProjectFrom, usePreferences } from './preferences';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Download, FolderOpen, Redo2, Save, Settings2, Undo2 } from 'lucide-react';
import logo from '../assets/logo.svg';
import { boundsOf, freeCorner, type Annotation, type Point } from '../figure/annotations';
import { checkFigure } from '../figure/caption';
import { checkScene } from '../figure/checks';
import { composeFigure } from '../figure/compose';
import { historyReducer, initHistory } from '../figure/history';
import { addPanels, applyTemplate, movePanel, removePanel } from '../figure/model';
import { writeProjectFile } from '../figure/projectFile';
import type { Profile } from '../figure/profile';
import { loadProject, saveProject as storeProject } from '../figure/storage';
import { createFigure, newId, type Assets, type Figure, type Panel, type Project } from '../figure/types';
import { downloadBlob } from '../utils/downloadBlob';
import type { OpenTab } from './App';
import AppearanceDialog from './AppearanceDialog';
import Canvas from './Canvas';
import { ImageTools, MarkSettings } from './AnnotationSettings';
import CaptionPanel from './CaptionPanel';
import { FileButton } from './controls';
import FigureView from './FigureView';
import ImageDetails from './ImageDetails';
import { measureText } from './measureText';
import LeftPanel from './LeftPanel';
import ProfileSettings from './ProfileSettings';
import { readImages } from './readImages';
import { exportFigure, formats, type Format } from './exportFigure';
import { PanelSettings, StyleSettings, TemplateSettings } from './Settings';
import { makeThumbnail } from './thumbnail';
import Toolbar from './Toolbar';
import { toolKeys, type Tool } from './tools';
import useAssetUrls from './useAssetUrls';

type SaveState = 'loading' | 'new' | 'saving' | 'saved' | 'failed' | 'unavailable';
type Inspector = 'Design' | 'Image' | 'Caption';

const saveMessages: Record<SaveState, string> = {
    loading: 'Loading…',
    new: 'Not saved yet',
    saving: 'Saving…',
    saved: 'Saved in this browser',
    failed: 'Autosave failed: save the project to a file',
    unavailable: 'Stored work could not be read; autosave is off',
};

interface Props {
    tab: OpenTab;
    active: boolean;
    onRename: (id: string, name: string) => void;
    onFile: (file: File) => void;
}

const Editor = ({ tab, active, onRename, onFile }: Props) => {
    const [history, dispatch] = useReducer(historyReducer, undefined, () => initHistory(tab.initial?.project ?? newProjectFrom(loadPreferences())));
    const preferences = usePreferences();
    const [assets, setAssets] = useState<Assets>(tab.initial?.assets ?? {});
    const [inspector, setInspector] = useState<Inspector>('Design');
    const [hand, setHand] = useState(false);
    const [appearance, setAppearance] = useState(false);
    const [figureId, setFigureId] = useState<string | null>(null);
    const [selected, setSelected] = useState<string | null>(null);
    const [saveState, setSaveState] = useState<SaveState>('loading');
    const [restored, setRestored] = useState(false);
    const [busy, setBusy] = useState(false);
    const [pickedFormat, setFormat] = useState<Format | null>(null);
    const format = pickedFormat ?? preferences.exportFormat;
    const [exported, setExported] = useState('');
    const [tool, setTool] = useState<Tool>('select');
    const [annotationId, setAnnotationId] = useState<string | null>(null);
    // Until something else is picked, the preferred ones apply.
    const [pickedColor, setColor] = useState<string | null>(null);
    const [line, setLine] = useState<{ assetId: string; pixels: number } | null>(null);
    const urls = useAssetUrls(assets);

    const project = history.present;
    const figure = project.figures.find(f => f.id === figureId) ?? project.figures[0];
    const ready = Object.values(figure.panels).every(panel => urls[panel.assetId]);
    const scene = useMemo(
        () => composeFigure(figure, assets, measureText, project),
        [figure, assets, project]
    );
    const selectedPanel = scene?.panels.find(panel => panel.id === selected);
    // Lettering order, shared by the figure, the caption and the warnings.
    const order = scene?.panels.map(panel => panel.id);

    const extras = { assets, calibrations: project.calibrations, redactions: project.redactions };

    // What storage already holds; anything else is waiting to be written.
    const stored = useRef<{ project: Project; assets: Assets } | null>(null);
    const pending = useRef<(() => void) | null>(null);
    const untouched = useRef(history.present);

    useEffect(() => {
        if (tab.initial) {
            setRestored(true);
            return;
        }
        loadProject(tab.id).then(
            found => {
                if (found) {
                    stored.current = found;
                    setAssets(found.assets);
                    dispatch({ type: 'load', project: found.project });
                } else {
                    stored.current = { project: untouched.current, assets };
                }
                setRestored(true);
                setSaveState(found ? 'saved' : 'new');
            },
            // Saving now could overwrite work that only failed to load.
            () => setSaveState('unavailable')
        );
    }, [tab.id]);

    useEffect(() => onRename(tab.id, project.name), [onRename, tab.id, project.name]);

    useEffect(() => {
        if (!restored) return;
        const last = stored.current;
        if (last && last.project === project && last.assets === assets) return;
        setSaveState('saving');
        const save = () => {
            pending.current = null;
            stored.current = { project, assets };
            storeProject(tab.id, project, assets)
                .then(() => setSaveState('saved'), () => setSaveState('failed'))
                .then(() => makeThumbnail(project, assets))
                .then(async thumbnail => {
                    if (thumbnail !== null) {
                        await storeProject(tab.id, stored.current!.project, stored.current!.assets, thumbnail);
                    }
                })
                // A missing picture is not worth reporting.
                .catch(() => {});
        };
        pending.current = save;
        const timer = setTimeout(save, 300);
        return () => clearTimeout(timer);
    }, [restored, project, assets, tab.id]);

    // Closing the tab or leaving the page must not lose the last edit.
    useEffect(() => {
        const flush = () => pending.current?.();
        window.addEventListener('pagehide', flush);
        return () => {
            window.removeEventListener('pagehide', flush);
            flush();
        };
    }, []);

    useEffect(() => {
        if (!active) return;
        const handleKey = (event: KeyboardEvent) => {
            if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z') return;
            if (isWithin(event.target, 'input[type=text], input[type=number], textarea')) return;
            event.preventDefault();
            dispatch({ type: event.shiftKey ? 'redo' : 'undo' });
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [active]);

    useEffect(() => {
        if (!active) return;
        const handleKey = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            if (isWithin(event.target, 'input, select, textarea, [aria-modal] *, [aria-modal]')) return;
            const next = toolKeys[event.key.toLowerCase()];
            if (!next) return;
            setHand(next === 'hand');
            if (next !== 'hand') setTool(next);
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [active]);

    const change = (update: (current: Figure) => Figure, key?: string) => {
        const id = figure.id;
        dispatch({
            type: 'change',
            key: key && `${id}:${key}`,
            update: p => ({ ...p, figures: p.figures.map(f => (f.id === id ? update(f) : f)) }),
        });
    };

    const changePanel = (panelId: string, update: (panel: Panel) => Panel, key?: string) => change(
        f => (f.panels[panelId] ? { ...f, panels: { ...f.panels, [panelId]: update(f.panels[panelId]) } } : f),
        key && `${panelId}:${key}`
    );
    const changeProject = (update: (p: Project) => Project) => dispatch({ type: 'change', update });

    const marks = selectedPanel ? figure.panels[selectedPanel.id].annotations ?? [] : [];

    const updateMarks = (panelId: string, update: (marks: Annotation[]) => Annotation[], key?: string) =>
        changePanel(panelId, panel => ({ ...panel, annotations: update(panel.annotations ?? []) }), key);

    const deleteMark = (id: string) => {
        if (selectedPanel) updateMarks(selectedPanel.id, list => list.filter(m => m.id !== id));
        setAnnotationId(null);
    };

    const letterCorner = figure.style.letterStyle === 'none' ? undefined : figure.style.letterPosition;

    const handleDraw = (panelId: string, points: Point[]) => {
        const { assetId } = figure.panels[panelId];
        const region = boundsOf(points);
        if (tool === 'calibrate') {
            const [from, to] = [points[0], points[points.length - 1]];
            setLine({ assetId, pixels: Math.hypot(to.x - from.x, to.y - from.y) });
        } else if (tool === 'mask') {
            if (region.width > 0 && region.height > 0) {
                changeProject(p => ({
                    ...p, redactions: { ...p.redactions, [assetId]: [...(p.redactions[assetId] ?? []), region] },
                }));
            }
        } else if (tool === 'inset') {
            if (region.width > 0 && region.height > 0) {
                changePanel(panelId, panel => ({
                    ...panel,
                    inset: { region, size: 0.4, corner: freeCorner([letterCorner, panel.scaleBar?.corner]) },
                }));
            }
        } else if (tool !== 'select') {
            const id = newId();
            const mark: Annotation = { id, type: tool, color: pickedColor ?? preferences.markColor, meaning: '', points, ...(tool === 'text' && { text: '*' }) };
            updateMarks(panelId, list => [...list, mark]);
            setAnnotationId(id);
        }
        setTool('select');
        setInspector('Design');
    };

    useEffect(() => {
        if (!active) return;
        const handleKey = (event: KeyboardEvent) => {
            if (event.key !== 'Delete') return;
            if (isWithin(event.target, 'input, select, textarea, [aria-modal] *, [aria-modal]')) return;
            if (annotationId) deleteMark(annotationId);
            else if (selectedPanel) change(f => removePanel(f, selectedPanel.id));
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    });

    // Choosing a profile restyles every figure in one undoable step.
    const applyProfile = (profile: Profile) => dispatch({
        type: 'change',
        update: p => ({ ...p, profile, figures: p.figures.map(f => ({ ...f, style: { ...f.style, ...profile.style } })) }),
    });

    const handleImages = async (files: File[]) => {
        setBusy(true);
        const { assets: added, rejected, multiPage } = await readImages(files);
        setAssets(current => ({ ...current, ...Object.fromEntries(added.map(a => [a.id, a])) }));
        const { photographer, licence } = preferences;
        changeProject(p => {
            const credit = Object.fromEntries(Object.entries({ photographer, licence })
                .filter(([key, value]) => value && p.profile.fields.some(field => field.key === key)));
            const metadata = { ...p.metadata };
            if (Object.keys(credit).length) for (const { id } of added) metadata[id] = { ...credit };
            const figures = p.figures.map(f => (f.id === figure.id ? addPanels(f, added.map(a => a.id)) : f));
            return { ...p, metadata, figures };
        });
        setBusy(false);
        if (multiPage.length > 0) alert(`Only the first page was read from: ${multiPage.join(', ')}`);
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

    const saveProject = async () => {
        const masked = project.figures.some(f => Object.values(f.panels).some(x => project.redactions[x.assetId]?.length));
        if (masked && !confirm('The project file keeps the original images, including everything you masked. Save it?')) return;
        try {
            downloadBlob(await writeProjectFile(project, assets), `${project.name.trim() || 'figures'}.tileflow`);
        } catch (error) {
            alert(`Could not save the project: ${(error as Error).message}`);
        }
    };

    const exportImage = async () => {
        if (!scene) return;
        const consent = checkFigure(figure, project.profile, project.metadata, order, extras).filter(issue => issue.kind === 'consent');
        if (consent.length > 0
            && !confirm(`${consent.map(issue => issue.message).join('\n')}\n\nExport anyway?`)) return;
        setBusy(true);
        try {
            const name = figure.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'figure';
            const blob = await exportFigure(format, scene, figure.style, urls);
            const fileName = `${name}-${figure.style.widthMm}mm-${figure.style.dpi}dpi.${format.toLowerCase().replace('tiff', 'tif')}`;
            downloadBlob(blob, fileName);
            const size = blob.size < 1e6 ? `${Math.ceil(blob.size / 1000)} kB` : `${(blob.size / 1e6).toFixed(1)} MB`;
            setExported(`${fileName}, ${size}`);
        } catch (error) {
            alert(`Could not export the figure: ${(error as Error).message}`);
        } finally {
            setBusy(false);
        }
    };

    const empty = !figure.layout;
    const printIssues = scene ? checkScene(scene, figure, project.profile) : [];
    const warnings = checkFigure(figure, project.profile, project.metadata, order, extras).length + printIssues.length;

    const select = (panelId: string, annotation?: string) => {
        setSelected(panelId);
        setAnnotationId(annotation ?? null);
        if (inspector === 'Caption') setInspector('Design');
    };
    const deselect = () => {
        setSelected(null);
        setAnnotationId(null);
    };

    return (
        <div className="editor" hidden={!active}>
            <aside className="left">
                <header>
                    <img src={logo} alt="" />
                    <input className="project-name" aria-label="Project name" value={project.name}
                        onChange={event => changeProject(p => ({ ...p, name: event.target.value }))} />
                </header>
                <div className="file-actions">
                    <button className="icon" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={history.past.length === 0}
                        onClick={() => dispatch({ type: 'undo' })}><Undo2 size={15} /></button>
                    <button className="icon" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={history.future.length === 0}
                        onClick={() => dispatch({ type: 'redo' })}><Redo2 size={15} /></button>
                    <FileButton label="Open project" accept=".tileflow" onFiles={([file]) => onFile(file)} iconOnly>
                        <FolderOpen size={15} />
                    </FileButton>
                    <button className="icon" aria-label="Save project" title="Save project file" onClick={saveProject}>
                        <Save size={15} />
                    </button>
                    <button className="icon" aria-label="Appearance settings" title="Appearance of arrows and other marks"
                        aria-pressed={appearance} onClick={() => setAppearance(!appearance)}><Settings2 size={15} /></button>
                    <span className="hint save-state">{saveMessages[saveState]}</span>
                </div>
                <LeftPanel
                    figures={project.figures}
                    figure={figure}
                    panels={scene?.panels ?? []}
                    assets={assets}
                    urls={urls}
                    selected={selected}
                    annotation={annotationId}
                    onFigure={id => { setFigureId(id); deselect(); }}
                    onNewFigure={addFigure}
                    onDeleteFigure={deleteFigure}
                    onSelect={select}
                    onImages={handleImages}
                    onUseAsset={assetId => change(f => addPanels(f, [assetId]))}
                />
            </aside>

            <main>
                {appearance && (
                    <AppearanceDialog
                        style={figure.style}
                        figures={project.figures.length}
                        onChange={(patch, key) => change(f => ({ ...f, style: { ...f.style, ...patch } }), key)}
                        onApplyAll={() => {
                            const { css, lineWidthPt } = figure.style;
                            changeProject(p => ({
                                ...p, figures: p.figures.map(f => ({ ...f, style: { ...f.style, css, lineWidthPt } })),
                            }));
                        }}
                        onClose={() => setAppearance(false)}
                    />
                )}
                <Canvas
                    width={scene?.width ?? 0}
                    height={scene?.height ?? 0}
                    fitKey={figure.id}
                    hand={hand}
                    rulers={preferences.rulers}
                    active={active}
                    onBackgroundClick={deselect}
                >
                    {zoom => scene && !empty && ready && (
                        <FigureView
                            scene={scene}
                            zoom={zoom}
                            style={figure.style}
                            assets={assets}
                            urls={urls}
                            selected={selected}
                            onSelect={setSelected}
                            onMove={(id, target, zone) => change(f => movePanel(f, id, target, zone))}
                            tool={tool}
                            annotation={annotationId}
                            onAnnotation={setAnnotationId}
                            onDraw={handleDraw}
                            onShift={(panelId, id, dx, dy) => updateMarks(panelId, list => list.map(m => (
                                m.id === id ? { ...m, points: m.points.map(q => ({ x: q.x + dx, y: q.y + dy })) } : m
                            )))}
                        />
                    )}
                </Canvas>
                {!scene && (
                    <p className="notice" role="status" aria-label="Layout problem">
                        The panels do not fit at this width and gap. Reduce the gap or widen the figure.
                    </p>
                )}
                {scene && empty && (
                    <div className="notice">
                        <p>Add images to start a figure.</p>
                        <label className="button primary">
                            Choose images
                            <input type="file" className="visually-hidden" accept="image/*,.tif,.tiff" multiple
                                onChange={event => { handleImages(Array.from(event.target.files ?? [])); event.target.value = ''; }} />
                        </label>
                    </div>
                )}
                {busy && <p className="notice">Working…</p>}
                <Toolbar tool={tool} hand={hand} onTool={t => { setTool(t); setHand(false); }} onHand={() => setHand(true)} />
                {scene && !empty && <p className="size">{scene.width} × {Math.round(scene.height)} mm</p>}
            </main>

            <aside className="right">
                <div className="export-bar">
                    <span className="hint" role="status" aria-label="Export result">{exported}</span>
                    <select aria-label="Export format" value={format} onChange={e => setFormat(e.target.value as Format)}>
                        {formats.map(f => <option key={f}>{f}</option>)}
                    </select>
                    <button className="primary" onClick={exportImage} disabled={busy || empty || !scene || !ready}>
                        <Download size={15} /> Export
                    </button>
                </div>
                <div className="inspector-tabs" role="tablist" aria-label="Inspector">
                    {(['Design', 'Image', 'Caption'] as const).map(name => (
                        <button key={name} role="tab" aria-selected={inspector === name} onClick={() => setInspector(name)}>
                            {name}
                            {name === 'Caption' && warnings > 0 && <span className="badge">{warnings}</span>}
                        </button>
                    ))}
                </div>
                <div className="inspector">
                {inspector === 'Design' && (
                    <>
                        {selectedPanel ? (
                            <>
                {selectedPanel && (
                    <MarkSettings
                        marks={marks}
                        selected={annotationId}
                        onSelect={setAnnotationId}
                        onDelete={deleteMark}
                        onChange={(id, patch, key) => {
                            if (patch.color) setColor(patch.color);
                            updateMarks(selectedPanel.id,
                                list => list.map(m => (m.id === id ? { ...m, ...patch } : m)), `${id}:${key}`);
                        }}
                    />
                )}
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
                    <ImageTools
                        key={selectedPanel.id}
                        panel={figure.panels[selectedPanel.id]}
                        source={selectedPanel.source}
                        barCorner={freeCorner([letterCorner, figure.panels[selectedPanel.id].inset?.corner])}
                        calibration={project.calibrations[selectedPanel.assetId]}
                        drawnLine={line?.assetId === selectedPanel.assetId ? line.pixels : null}
                        masks={project.redactions[selectedPanel.assetId]?.length ?? 0}
                        onCalibrate={calibration => {
                            changeProject(p => ({
                                ...p, calibrations: { ...p.calibrations, [selectedPanel.assetId]: calibration },
                            }));
                            setLine(null);
                        }}
                        onPanel={(patch, key) => changePanel(selectedPanel.id, panel => ({ ...panel, ...patch }), key)}
                        onClearMasks={() => changeProject(p => ({
                            ...p, redactions: { ...p.redactions, [selectedPanel.assetId]: [] },
                        }))}
                    />
                )}
                            </>
                        ) : (
                            <>
                                <section>
                                    <h2>Figure</h2>
                                    <div className="field">
                                        <label htmlFor={`name-${tab.id}`}>Figure name</label>
                                        <input id={`name-${tab.id}`} type="text" value={figure.name}
                                            onChange={event => change(f => ({ ...f, name: event.target.value }), 'name')} />
                                    </div>
                                </section>
                <TemplateSettings onApply={template => change(f => applyTemplate(f, template, order))} />
                <StyleSettings style={figure.style}
                    onChange={(patch, key) => change(f => ({ ...f, style: { ...f.style, ...patch } }), key)} />
                <ProfileSettings profile={project.profile} onUse={applyProfile} />
                            </>
                        )}
                    </>
                )}
                {inspector === 'Image' && (
                    <>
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
                        {!selectedPanel && <p className="hint pad">Select a panel to describe its image.</p>}
                    </>
                )}
                {inspector === 'Caption' && (
                <CaptionPanel
                    key={figure.id}
                    figure={figure}
                    order={order}
                    extras={extras}
                    printIssues={printIssues}
                    profile={project.profile}
                    metadata={project.metadata}
                    assets={assets}
                    onText={(patch, key) => change(f => ({ ...f, ...patch }), key)}
                    onImport={metadata => dispatch({ type: 'change', update: p => ({ ...p, metadata }) })}
                />
                )}
                </div>
            </aside>
        </div>
    );
};

export default Editor;
