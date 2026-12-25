import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

class FakeImage {
    width = 400; height = 300;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(url: string) { queueMicrotask(() => (url.includes('broken') ? this.onerror?.() : this.onload?.())); }
}

beforeAll(() => {
    let n = 0;
    vi.stubGlobal('Image', FakeImage);
    HTMLCanvasElement.prototype.getContext = (() => null) as never;
    URL.createObjectURL = (blob: Blob) => `blob:${(blob as File).name ?? ''}-${++n}`;
    URL.revokeObjectURL = () => {};
});
beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    window.alert = vi.fn();
});
afterEach(cleanup);

const start = async () => {
    const view = render(<App />);
    await screen.findByText('Saved in this browser');
    return view;
};
const add = (...names: string[]) =>
    fireEvent.change(screen.getByLabelText('Add images'), {
        target: { files: names.map(name => new File(['x'], name, { type: 'image/png' })) },
    });
const panels = () => screen.queryAllByRole('button', { name: /^Panel / }).map(p => p.getAttribute('aria-label'));

describe('App', () => {
    it('letters added images and restores them after a reload', async () => {
        await start();
        add('one.png', 'two.png');
        await waitFor(() => expect(panels()).toEqual(['Panel A: one.png', 'Panel B: two.png']));
        await screen.findByText('Saved in this browser');
        cleanup();
        await start();
        await waitFor(() => expect(panels()).toEqual(['Panel A: one.png', 'Panel B: two.png']));
    });

    it('re-letters after removal and can undo it', async () => {
        await start();
        add('one.png', 'two.png');
        fireEvent.click(await screen.findByRole('button', { name: 'Panel A: one.png' }));
        fireEvent.click(screen.getByRole('button', { name: 'Remove panel' }));
        expect(panels()).toEqual(['Panel A: two.png']);
        fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
        expect(panels()).toEqual(['Panel A: one.png', 'Panel B: two.png']);
    });

    it('keeps separate panels in separate figures', async () => {
        await start();
        add('one.png');
        await screen.findByRole('button', { name: 'Panel A: one.png' });
        fireEvent.click(screen.getByRole('button', { name: 'New figure' }));
        expect(panels()).toEqual([]);
        fireEvent.click(screen.getByRole('tab', { name: 'Fig. 1' }));
        expect(panels()).toEqual(['Panel A: one.png']);
    });

    it('names images it cannot read and adds the rest', async () => {
        await start();
        add('broken.tif', 'ok.png');
        await waitFor(() => expect(panels()).toEqual(['Panel A: ok.png']));
        expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('broken.tif'));
    });

    it('keeps the current work when a project file is invalid', async () => {
        await start();
        add('one.png');
        await screen.findByRole('button', { name: 'Panel A: one.png' });
        fireEvent.change(screen.getByLabelText('Open project'), { target: { files: [new File(['junk'], 'x.tileflow')] } });
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('not a TileFlow project')));
        expect(panels()).toEqual(['Panel A: one.png']);
    });

    it('explains when the panels cannot fit', async () => {
        await start();
        add('one.png', 'two.png');
        await screen.findByRole('button', { name: 'Panel A: one.png' });
        fireEvent.change(screen.getByLabelText('Width (mm)'), { target: { value: '20' } });
        fireEvent.change(screen.getByLabelText('Gap (mm)'), { target: { value: '30' } });
        expect(screen.getByRole('status', { name: 'Layout problem' }).textContent).toMatch(/do not fit/);
    });
});
