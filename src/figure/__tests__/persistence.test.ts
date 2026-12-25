import 'fake-indexeddb/auto';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { historyReducer, initHistory } from '../history';
import { addPanels } from '../model';
import { readProjectFile, writeProjectFile } from '../projectFile';
import { loadStored, storeProject } from '../storage';
import { createFigure, createProject, type Asset, type Project } from '../types';

const asset: Asset = { id: 'a1', name: 'a.png', width: 4, height: 2, blob: new Blob(['pixels'], { type: 'image/png' }) };
const project: Project = { ...createProject(), figures: [addPanels(createFigure('Fig. 1'), ['a1'])] };
const assets = { a1: asset, unused: { ...asset, id: 'unused' } };

describe('project file', () => {
    it('round-trips the project with only the images it uses', async () => {
        const back = await readProjectFile(await writeProjectFile(project, assets));
        expect(back.project).toEqual(project);
        expect(Object.keys(back.assets)).toEqual(['a1']);
        expect(await back.assets.a1.blob.text()).toBe('pixels');
        expect(back.assets.a1.blob.type).toBe('image/png');
    });

    const zip = (json: unknown) => new Blob([new Uint8Array(zipSync({ 'project.json': strToU8(JSON.stringify(json)) }))]);

    it('opens a stage 1 file and leaves out details of unused images', async () => {
        const { profile, metadata, ...rest } = project;
        const figures = rest.figures.map(({ title, note, ...figure }) => figure);
        const image = { id: 'a1', name: 'a.png', width: 4, height: 2, type: 'image/png' };
        const old = new Blob([new Uint8Array(zipSync({
            'project.json': strToU8(JSON.stringify({ version: 1, figures, assets: [image] })),
            'images/a1': strToU8('pixels'),
        }))]);
        expect((await readProjectFile(old)).project).toEqual(project);

        const noOrder = figures.map(({ style: { letterOrder, ...style }, ...figure }) => ({ ...figure, style }));
        const older = new Blob([new Uint8Array(zipSync({
            'project.json': strToU8(JSON.stringify({ version: 1, figures: noOrder, assets: [image] })),
            'images/a1': strToU8('pixels'),
        }))]);
        expect((await readProjectFile(older)).project).toEqual(project);

        const withDetails = { ...project, metadata: { a1: { description: 'kept' }, unused: { locality: 'secret' } } };
        const back = await readProjectFile(await writeProjectFile(withDetails, assets));
        expect(back.project.metadata).toEqual({ a1: { description: 'kept' } });
    });

    it('keeps the original of a converted image', async () => {
        const original = new Blob(['tiff bytes'], { type: 'image/tiff' });
        const back = await readProjectFile(await writeProjectFile(project, { a1: { ...asset, original } }));
        expect(await back.assets.a1.original!.text()).toBe('tiff bytes');
    });

    it('keeps marks, calibration and masks, and rejects malformed ones', async () => {
        const [figure] = project.figures;
        const [id] = Object.keys(figure.panels);
        const mark = { id: 'm', type: 'arrow' as const, color: 'yellow' as const, meaning: 'gills', points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] };
        const marked = (annotation: unknown) => ({
            ...project,
            figures: [{ ...figure, panels: { [id]: { ...figure.panels[id], annotations: [annotation] } } }],
            calibrations: { a1: { unitPerPx: 2, unit: 'mm' as const } },
            redactions: { a1: [{ x: 0, y: 0, width: 1, height: 1 }] },
        });
        const good = marked(mark) as Project;
        expect((await readProjectFile(await writeProjectFile(good, assets))).project).toEqual(good);
        for (const bad of [{ ...mark, color: 'url(x)' }, { ...mark, points: [] }, { ...mark, type: 'script' }]) {
            await expect(readProjectFile(await writeProjectFile(marked(bad) as Project, assets))).rejects.toThrow(/damaged/);
        }
    });

    it('rejects anything that is not a consistent project', async () => {
        await expect(readProjectFile(new Blob(['nope']))).rejects.toThrow(/not a TileFlow project/);
        await expect(readProjectFile(zip({ version: 99 }))).rejects.toThrow(/version/);
        await expect(readProjectFile(zip({ version: 1, figures: [], assets: [] }))).rejects.toThrow(/no figures/);
        const figure = project.figures[0];
        await expect(readProjectFile(zip({ version: 1, figures: [figure], assets: [] }))).rejects.toThrow(/missing image/);
        await expect(readProjectFile(zip({ version: 1, figures: [{ ...figure, panels: {} }], assets: [] }))).rejects.toThrow(/damaged/);
        await expect(readProjectFile(zip({ version: 1, figures: [{ ...figure, style: null }], assets: [] }))).rejects.toThrow(/damaged/);
        const style = { ...figure.style, letterPosition: 'middle' };
        await expect(readProjectFile(zip({ version: 1, figures: [{ ...figure, style }], assets: [] }))).rejects.toThrow(/damaged/);
    });
});

describe('autosave', () => {
    it('stores and restores; an empty database gives null', async () => {
        expect(await loadStored()).toBeNull();
        await storeProject(project, assets);
        const stored = (await loadStored())!;
        expect(stored.project).toEqual(project);
        expect(Object.keys(stored.assets)).toEqual(['a1']);
    });
});

describe('history', () => {
    it('undoes and redoes, and a new change drops the redo branch', () => {
        const empty = createProject();
        let state = historyReducer(initHistory(empty), { type: 'change', update: () => project });
        state = historyReducer(state, { type: 'undo' });
        expect(state.present).toBe(empty);
        state = historyReducer(state, { type: 'redo' });
        expect(state.present).toBe(project);
        state = historyReducer(historyReducer(state, { type: 'undo' }), { type: 'change', update: p => ({ ...p }) });
        expect(state.future).toEqual([]);
    });

    it('merges consecutive changes with the same key into one undo step', () => {
        let state = initHistory(createProject());
        for (const name of ['a', 'ab']) {
            state = historyReducer(state, { type: 'change', key: 'name', update: p => ({ ...p, figures: [{ ...p.figures[0], name }] }) });
        }
        expect(state.past).toHaveLength(1);
    });
});
