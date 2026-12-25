import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { addPanels } from '../model';
import { deleteProject, listProjects, loadProject, saveProject } from '../storage';
import { createFigure, createProject, type Asset, type Project } from '../types';

const asset = (id: string): Asset => ({ id, name: `${id}.png`, width: 4, height: 2, blob: new Blob([id]) });
const using = (name: string, ...ids: string[]): Project =>
    ({ ...createProject(), name, figures: [addPanels(createFigure('Fig. 1'), ids)] });

beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
});

const storedAssets = async () => {
    const db = await new Promise<IDBDatabase>(resolve => {
        const request = indexedDB.open('tileflow');
        request.onsuccess = () => resolve(request.result);
    });
    const keys = await new Promise<IDBValidKey[]>(resolve => {
        const request = db.transaction('assets').objectStore('assets').getAllKeys();
        request.onsuccess = () => resolve(request.result);
    });
    db.close();
    return keys;
};

describe('project storage', () => {
    it('keeps several projects and lists the newest first, with thumbnails', async () => {
        await saveProject('1', using('first', 'a'), { a: asset('a') }, 'data:one');
        await new Promise(resolve => setTimeout(resolve, 5));
        await saveProject('2', using('second', 'b'), { b: asset('b') });
        expect((await listProjects()).map(p => [p.name, p.thumbnail])).toEqual([['second', undefined], ['first', 'data:one']]);
        await saveProject('1', using('renamed', 'a'), { a: asset('a') });
        expect((await listProjects())[0]).toMatchObject({ name: 'renamed', thumbnail: 'data:one' });
        expect((await loadProject('2'))!.assets.b.name).toBe('b.png');
        expect(await loadProject('missing')).toBeNull();
    });

    it('removes an image only when no project uses it', async () => {
        await saveProject('1', using('one', 'shared', 'own'), { shared: asset('shared'), own: asset('own') });
        await saveProject('2', using('two', 'shared'), { shared: asset('shared') });
        await deleteProject('1');
        expect(await storedAssets()).toEqual(['shared']);
    });

    it('does not bring a deleted project back with a late write', async () => {
        await saveProject('late', using('late', 'a'), { a: asset('a') });
        await deleteProject('late');
        await saveProject('late', using('late', 'a'), { a: asset('a') }, 'data:thumbnail');
        expect(await listProjects()).toEqual([]);
    });

    it('turns the autosave of earlier versions into the first project', async () => {
        const { name, ...old } = using('x', 'a');
        await new Promise<void>(resolve => {
            const request = indexedDB.open('tileflow', 1);
            request.onupgradeneeded = () => {
                request.result.createObjectStore('project');
                request.result.createObjectStore('assets', { keyPath: 'id' });
            };
            request.onsuccess = () => {
                const transaction = request.result.transaction(['project', 'assets'], 'readwrite');
                transaction.objectStore('project').put(old, 'current');
                transaction.objectStore('assets').put(asset('a'));
                transaction.oncomplete = () => { request.result.close(); resolve(); };
            };
        });
        const [migrated, ...rest] = await listProjects();
        expect(rest).toEqual([]);
        expect(migrated.name).toBe('Untitled');
        const loaded = (await loadProject(migrated.id))!;
        expect(loaded.project.figures).toEqual(old.figures);
        expect(Object.keys(loaded.assets)).toEqual(['a']);
    });
});
