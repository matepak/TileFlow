import { usedAssets } from './projectFile';
import { upgradeProject, type Asset, type Assets, type Project } from './types';

const DB = 'tileflow';

const open = (): Promise<IDBDatabase> =>
    new Promise((resolve, reject) => {
        const request = indexedDB.open(DB, 1);
        request.onupgradeneeded = () => {
            request.result.createObjectStore('project');
            request.result.createObjectStore('assets', { keyPath: 'id' });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });

const result = <T>(request: IDBRequest<T>): Promise<T> =>
    new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });

/** Writes the project and keeps the image store in step, in one transaction. */
export const storeProject = async (project: Project, assets: Assets): Promise<void> => {
    const db = await open();
    try {
        const transaction = db.transaction(['project', 'assets'], 'readwrite');
        const done = new Promise<void>((resolve, reject) => {
            transaction.oncomplete = () => resolve();
            transaction.onabort = transaction.onerror = () => reject(transaction.error);
        });
        const store = transaction.objectStore('assets');
        const used = usedAssets(project, assets);
        const existing = store.getAllKeys();
        existing.onsuccess = () => {
            const keys = new Set(existing.result as string[]);
            for (const id of keys) if (!used[id]) store.delete(id);
            // Images never change once added, so only new ones are written.
            for (const asset of Object.values(used)) if (!keys.has(asset.id)) store.put(asset);
        };
        transaction.objectStore('project').put(project, 'current');
        await done;
    } finally {
        db.close();
    }
};

export const loadStored = async (): Promise<{ project: Project; assets: Assets } | null> => {
    const db = await open();
    try {
        const transaction = db.transaction(['project', 'assets']);
        const [project, list] = await Promise.all([
            result<Project | undefined>(transaction.objectStore('project').get('current')),
            result<Asset[]>(transaction.objectStore('assets').getAll()),
        ]);
        return project ? { project: upgradeProject(project), assets: Object.fromEntries(list.map(asset => [asset.id, asset])) } : null;
    } finally {
        db.close();
    }
};
