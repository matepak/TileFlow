import { usedAssets } from './projectFile';
import { newId, upgradeProject, type Asset, type Assets, type Project } from './types';

const DB = 'tileflow';
/** Fired after a write, so lists can refresh. */
export const STORED_EVENT = 'tileflow:stored';

interface ProjectRecord {
    id: string;
    updated: number;
    project: Project;
    thumbnail?: string;
}

export interface ProjectSummary {
    id: string;
    name: string;
    updated: number;
    thumbnail?: string;
}

const open = (): Promise<IDBDatabase> =>
    new Promise((resolve, reject) => {
        const request = indexedDB.open(DB, 2);
        request.onupgradeneeded = event => {
            const db = request.result;
            const projects = db.createObjectStore('projects', { keyPath: 'id' });
            if (event.oldVersion === 0) {
                db.createObjectStore('assets', { keyPath: 'id' });
                return;
            }
            // Version 1 held a single autosave. It becomes the first project.
            const old = request.transaction!.objectStore('project').get('current');
            old.onsuccess = () => {
                if (old.result) {
                    projects.put({ id: newId(), updated: Date.now(), project: upgradeProject(old.result) });
                }
                db.deleteObjectStore('project');
            };
        };
        request.onsuccess = () => {
            // Let a newer version of the app in another tab upgrade.
            request.result.onversionchange = () => request.result.close();
            resolve(request.result);
        };
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error('Close other TileFlow tabs and reload'));
    });

const result = <T>(request: IDBRequest<T>): Promise<T> =>
    new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });

const withDb = async <T>(use: (db: IDBDatabase) => Promise<T>): Promise<T> => {
    const db = await open();
    try {
        return await use(db);
    } finally {
        db.close();
    }
};

/** Runs a change to the projects, then drops images no project refers to, atomically. */
const write = async (
    change: (records: Map<string, ProjectRecord>, projects: IDBObjectStore) => void,
    added: Asset[] = []
): Promise<void> => {
    await withDb(async db => {
        const transaction = db.transaction(['projects', 'assets'], 'readwrite');
        const done = new Promise<void>((resolve, reject) => {
            transaction.oncomplete = () => resolve();
            transaction.onabort = transaction.onerror = () => reject(transaction.error);
        });
        const projects = transaction.objectStore('projects');
        const images = transaction.objectStore('assets');
        const all = projects.getAll();
        all.onsuccess = () => {
            const records = new Map((all.result as ProjectRecord[]).map(r => [r.id, r]));
            change(records, projects);
            const used = new Set([...records.values()].flatMap(
                r => r.project.figures.flatMap(f => Object.values(f.panels).map(p => p.assetId))));
            const keys = images.getAllKeys();
            keys.onsuccess = () => {
                const stored = new Set(keys.result as string[]);
                for (const id of stored) if (!used.has(id)) images.delete(id);
                // Images never change once added, so only new ones are written.
                for (const asset of added) if (!stored.has(asset.id) && used.has(asset.id)) images.put(asset);
            };
        };
        await done;
    });
    globalThis.dispatchEvent?.(new Event(STORED_EVENT));
};

/** Ids are never reused, so a write that arrives after a delete is simply dropped. */
const deleted = new Set<string>();

export const saveProject = (id: string, project: Project, assets: Assets, thumbnail?: string): Promise<void> =>
    write((records, store) => {
        if (deleted.has(id)) return;
        const record = { id, updated: Date.now(), project, thumbnail: thumbnail ?? records.get(id)?.thumbnail };
        records.set(id, record);
        store.put(record);
    }, Object.values(usedAssets(project, assets)));

export const deleteProject = (id: string): Promise<void> => {
    deleted.add(id);
    return write((records, store) => {
        records.delete(id);
        store.delete(id);
    });
};

export const listProjects = (): Promise<ProjectSummary[]> =>
    withDb(async db => {
        const records = await result<ProjectRecord[]>(db.transaction('projects').objectStore('projects').getAll());
        return records
            .map(({ id, updated, thumbnail, project }) => ({ id, updated, thumbnail, name: project.name }))
            .sort((a, b) => b.updated - a.updated);
    });

export const loadProject = (id: string): Promise<{ project: Project; assets: Assets } | null> =>
    withDb(async db => {
        const transaction = db.transaction(['projects', 'assets']);
        const images = transaction.objectStore('assets');
        const record = await result<ProjectRecord | undefined>(transaction.objectStore('projects').get(id));
        if (!record) return null;
        const project = upgradeProject(record.project);
        const ids = new Set(project.figures.flatMap(f => Object.values(f.panels).map(p => p.assetId)));
        const list = await Promise.all([...ids].map(assetId => result<Asset | undefined>(images.get(assetId))));
        const assets = Object.fromEntries(list.flatMap(asset => (asset ? [[asset.id, asset]] : [])));
        return { project, assets };
    });
