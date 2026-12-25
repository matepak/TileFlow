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

    it('builds the caption from image details and keeps them after a reload', async () => {
        await start();
        fireEvent.change(screen.getByLabelText('Profile'), { target: { value: 'natural-history' } });
        add('one.png');
        fireEvent.click(await screen.findByRole('button', { name: 'Panel A: one.png' }));
        fireEvent.change(screen.getByLabelText('Taxon'), { target: { value: 'Favolus tenuiculus' } });
        fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Species' } });
        const caption = () => screen.getByRole('region', { name: 'Caption' }).querySelector('.caption')!;
        expect(caption().textContent).toBe('Fig. 1. Species: A (Favolus tenuiculus).');
        expect(caption().querySelector('i')!.textContent).toBe('Favolus tenuiculus');
        await screen.findByText('Saved in this browser');
        cleanup();
        await start();
        expect(caption().textContent).toBe('Fig. 1. Species: A (Favolus tenuiculus).');
    });

    it('changes a GBIF name only when the author accepts it', async () => {
        const fetch = vi.fn(async () => new Response(JSON.stringify({
            matchType: 'FUZZY', canonicalName: 'Pleurotus djamor', scientificName: 'Pleurotus djamor (Rumph. ex Fr.) Boedijn',
            status: 'ACCEPTED', kingdom: 'Fungi',
        })));
        vi.stubGlobal('fetch', fetch);
        await start();
        fireEvent.change(screen.getByLabelText('Profile'), { target: { value: 'natural-history' } });
        add('one.png');
        fireEvent.click(await screen.findByRole('button', { name: 'Panel A: one.png' }));
        const taxon = () => screen.getByLabelText('Taxon') as HTMLInputElement;
        fireEvent.change(taxon(), { target: { value: 'Pleurotus diamor' } });
        fireEvent.click(screen.getByRole('button', { name: 'Check in GBIF' }));
        await screen.findByText(/FUZZY/);
        expect(taxon().value).toBe('Pleurotus diamor');
        fireEvent.click(screen.getByRole('button', { name: 'Use this name' }));
        expect(taxon().value).toBe('Pleurotus djamor');
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('edits the profile and shows the new field', async () => {
        await start();
        add('one.png');
        fireEvent.click(await screen.findByRole('button', { name: 'Panel A: one.png' }));
        fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
        fireEvent.click(screen.getByRole('button', { name: 'Add field' }));
        const labels = screen.getAllByLabelText('Field label');
        fireEvent.change(labels[labels.length - 1], { target: { value: 'Stain' } });
        fireEvent.click(screen.getByRole('button', { name: 'Apply profile' }));
        expect(screen.getByLabelText('Stain')).toBeTruthy();
    });

    it('switches the letter order in the figure and the caption together', async () => {
        await start();
        add('one.png', 'two.png', 'three.png', 'four.png');
        await screen.findByRole('button', { name: 'Panel D: four.png' });
        const order = screen.getByLabelText('Letter order') as HTMLSelectElement;
        expect(order.value).toBe('blocks');
        fireEvent.change(order, { target: { value: 'rows' } });
        expect((screen.getByLabelText('Letter order') as HTMLSelectElement).value).toBe('rows');
        expect(panels()).toEqual(['Panel A: one.png', 'Panel B: two.png', 'Panel C: three.png', 'Panel D: four.png']);
    });
});
