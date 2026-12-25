import { strFromU8, strToU8, unzip, zip, type Unzipped, type Zippable } from 'fflate';
import { annotationTypes, colors, units } from './annotations';
import { hexColor } from './color';
import { panelOrder } from './model';
import { parseProfile } from './profile';
import { barLabels, corners, defaultStyle, letterOrders, letterStyles, type Assets, type Figure, type LayoutNode, type Metadata, type Project, upgradeProject, upgradeStyle } from './types';

/** Assets referenced by at least one panel. */
export const usedAssets = (project: Project, assets: Assets): Assets => {
    const used = new Set(project.figures.flatMap(figure => Object.values(figure.panels).map(panel => panel.assetId)));
    return Object.fromEntries(Object.entries(assets).filter(([id]) => used.has(id)));
};

export const writeProjectFile = async (project: Project, assets: Assets): Promise<Blob> => {
    const files: Zippable = {};
    const list = [];
    for (const { blob, original, ...asset } of Object.values(usedAssets(project, assets))) {
        if (original) files[`originals/${asset.id}`] = [new Uint8Array(await original.arrayBuffer()), { level: 0 }];
        // Images are already compressed, so they are only stored.
        files[`images/${asset.id}`] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
        list.push({ ...asset, type: blob.type, ...(original && { originalType: original.type }) });
    }
    // Details of images that are no longer used stay out of the file.
    const used = usedAssets(project, assets);
    const inUse = <T>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).filter(([id]) => used[id]));
    files['project.json'] = strToU8(JSON.stringify({
        ...project,
        metadata: inUse(project.metadata),
        calibrations: inUse(project.calibrations),
        redactions: inUse(project.redactions),
        assets: list,
    }, null, 2));
    const data = await new Promise<Uint8Array>((resolve, reject) =>
        zip(files, (error, out) => (error ? reject(error) : resolve(out))));
    return new Blob([new Uint8Array(data)], { type: 'application/zip' });
};

const damaged = () => new Error('The project file is damaged');

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const isLayout = (node: unknown): node is LayoutNode => {
    if (!isRecord(node)) return false;
    if (node.type === 'panel') return typeof node.id === 'string';
    return (node.type === 'row' || node.type === 'column')
        && Array.isArray(node.children) && node.children.length > 0 && node.children.every(isLayout);
};

const checkMetadata = (metadata: unknown): Metadata => {
    if (metadata === undefined) return {};
    const valid = isRecord(metadata) && Object.values(metadata).every(
        values => isRecord(values) && Object.values(values).every(value => typeof value === 'string'));
    if (!valid) throw damaged();
    return metadata as Metadata;
};

const number = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isPoint = (p: unknown) => isRecord(p) && number(p.x) && number(p.y);
const isRect = (r: unknown) => isRecord(r) && number(r.x) && number(r.y) && number(r.width) && number(r.height)
    && r.width > 0 && r.height > 0;
const oneOf = (value: unknown, allowed: readonly unknown[]) => allowed.includes(value);

const isHex = (value: unknown) => typeof value === 'string' && hexColor.test(value);
const optionalColor = (value: unknown) => value === undefined || isHex(value);

const checkPanelExtras = ({ annotations, scaleBar, inset }: Record<string, unknown>) => {
    const annotationOk = (a: unknown) => isRecord(a) && typeof a.id === 'string' && typeof a.meaning === 'string'
        && oneOf(a.type, annotationTypes) && (oneOf(a.color, Object.keys(colors)) || isHex(a.color)) && optionalColor(a.background)
        && (a.text === undefined || typeof a.text === 'string')
        && Array.isArray(a.points) && a.points.length >= (a.type === 'text' || a.type === 'north' ? 1 : 2)
        && a.points.every(isPoint);
    if (annotations !== undefined && !(Array.isArray(annotations) && annotations.every(annotationOk))) throw damaged();
    if (scaleBar !== undefined && !(isRecord(scaleBar) && number(scaleBar.length) && scaleBar.length > 0
        && oneOf(scaleBar.unit, Object.keys(units)) && oneOf(scaleBar.corner, corners)
        && optionalColor(scaleBar.color))) throw damaged();
    if (inset !== undefined && !(isRecord(inset) && isRect(inset.region) && oneOf(inset.corner, corners)
        && number(inset.size) && inset.size > 0 && inset.size <= 1 && optionalColor(inset.color))) throw damaged();
};

const checkImageExtras = (calibrations: unknown = {}, redactions: unknown = {}) => {
    const calibrated = isRecord(calibrations) && Object.values(calibrations).every(
        c => isRecord(c) && number(c.unitPerPx) && c.unitPerPx > 0 && oneOf(c.unit, Object.keys(units)));
    const masked = isRecord(redactions) && Object.values(redactions).every(list => Array.isArray(list) && list.every(isRect));
    if (!calibrated || !masked) throw damaged();
    return { calibrations, redactions } as Pick<Project, 'calibrations' | 'redactions'>;
};

const checkFigure = (figure: unknown, assetIds: Set<string>): Figure => {
    if (!isRecord(figure) || typeof figure.id !== 'string' || typeof figure.name !== 'string'
        || !isRecord(figure.style) || !isRecord(figure.panels)
        || !(figure.layout === null || isLayout(figure.layout))) throw damaged();
    if ([figure.title, figure.note].some(text => text !== undefined && typeof text !== 'string')) throw damaged();

    // Files saved by earlier stages lack the newer settings.
    figure.style = upgradeStyle(figure.style as Record<string, unknown>);
    for (const [key, fallback] of Object.entries(defaultStyle)) {
        const value = (figure.style as Record<string, unknown>)[key];
        if (typeof value !== typeof fallback) throw damaged();
        if (typeof value === 'number' && !(value >= 0 && Number.isFinite(value))) throw damaged();
    }

    if (!(letterStyles as readonly unknown[]).includes((figure.style as Record<string, unknown>).letterStyle)
        || !(letterOrders as readonly unknown[]).includes((figure.style as Record<string, unknown>).letterOrder)
        || !oneOf((figure.style as Record<string, unknown>).scaleBarLabel, barLabels)
        || !(corners as readonly unknown[]).includes((figure.style as Record<string, unknown>).letterPosition)) throw damaged();

    const ids = panelOrder(figure.layout as LayoutNode | null);
    const panels = figure.panels;
    if (new Set(ids).size !== ids.length || ids.length !== Object.keys(panels).length) throw damaged();
    for (const id of ids) {
        const panel = panels[id];
        if (!isRecord(panel) || typeof panel.assetId !== 'string' || !isRecord(panel.crop)) throw damaged();
        const { aspect, zoom, x, y } = panel.crop;
        const inRange = (value: unknown) => typeof value === 'number' && value >= 0 && value <= 1;
        if (!(aspect === null || (typeof aspect === 'number' && aspect > 0))
            || !(typeof zoom === 'number' && zoom >= 1) || !inRange(x) || !inRange(y)) throw damaged();
        checkPanelExtras(panel);
        if (!assetIds.has(panel.assetId)) throw new Error('The project file has a missing image');
    }
    return figure as unknown as Figure;
};

export const readProjectFile = async (file: Blob): Promise<{ project: Project; assets: Assets }> => {
    let files: Unzipped;
    let data: unknown;
    try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        files = await new Promise<Unzipped>((resolve, reject) =>
            unzip(bytes, (error, out) => (error ? reject(error) : resolve(out))));
        data = JSON.parse(strFromU8(files['project.json']));
    } catch {
        throw new Error('This is not a TileFlow project file');
    }
    if (!isRecord(data) || data.version !== 1) throw new Error('Unsupported project version');
    if (!Array.isArray(data.figures) || !Array.isArray(data.assets)) throw damaged();
    if (data.figures.length === 0) throw new Error('The project has no figures');

    const assets: Assets = {};
    for (const entry of data.assets) {
        if (!isRecord(entry) || typeof entry.id !== 'string' || typeof entry.name !== 'string'
            || !(typeof entry.width === 'number' && entry.width > 0)
            || !(typeof entry.height === 'number' && entry.height > 0)) throw damaged();
        const bytes = files[`images/${entry.id}`];
        if (!bytes) throw new Error('The project file has a missing image');
        const type = typeof entry.type === 'string' ? entry.type : '';
        assets[entry.id] = {
            id: entry.id, name: entry.name, width: entry.width, height: entry.height,
            blob: new Blob([new Uint8Array(bytes)], { type }),
        };
        if (typeof entry.originalType === 'string') {
            const original = files[`originals/${entry.id}`];
            if (!original) throw new Error('The project file has a missing image');
            assets[entry.id].original = new Blob([new Uint8Array(original)], { type: entry.originalType });
        }
    }
    const assetIds = new Set(Object.keys(assets));
    if (data.name !== undefined && typeof data.name !== 'string') throw damaged();
    const project = upgradeProject({
        version: 1,
        name: data.name as string,
        figures: data.figures.map(f => checkFigure(f, assetIds)),
        profile: data.profile === undefined ? undefined! : parseProfile(data.profile),
        metadata: checkMetadata(data.metadata),
        ...checkImageExtras(data.calibrations, data.redactions),
    });
    return { project, assets };
};
