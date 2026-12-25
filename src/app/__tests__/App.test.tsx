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
    // jsdom has no PointerEvent, so coordinates would be dropped.
    vi.stubGlobal('PointerEvent', class extends MouseEvent {});
    // jsdom only captures pointers it created itself.
    Element.prototype.setPointerCapture = () => {};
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
    fireEvent.click(await screen.findByRole('button', { name: 'New project' }));
    await screen.findByText('Not saved yet');
    return view;
};
/** Reload, then open the newest project from the home screen. */
const reload = async () => {
    await screen.findByText('Saved in this browser');
    cleanup();
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /^Open Untitled/ }));
    await screen.findByText('Saved in this browser');
};
const tab = (name: string | RegExp) => fireEvent.click(screen.getByRole('tab', { name }));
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
        await reload();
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
        tab('Image');
        fireEvent.change(screen.getByLabelText('Taxon'), { target: { value: 'Favolus tenuiculus' } });
        tab(/^Caption/);
        fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Species' } });
        const caption = () => screen.getByRole('region', { name: 'Caption' }).querySelector('.caption')!;
        expect(caption().textContent).toBe('Fig. 1. Species: A (Favolus tenuiculus).');
        expect(caption().querySelector('i')!.textContent).toBe('Favolus tenuiculus');
        await reload();
        tab(/^Caption/);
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
        tab('Image');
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
        await screen.findByRole('button', { name: 'Panel A: one.png' });
        fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
        fireEvent.click(screen.getByRole('button', { name: 'Add field' }));
        const labels = screen.getAllByLabelText('Field label');
        fireEvent.change(labels[labels.length - 1], { target: { value: 'Stain' } });
        fireEvent.click(screen.getByRole('button', { name: 'Apply profile' }));
        fireEvent.click(screen.getByRole('button', { name: 'Panel A: one.png' }));
        tab('Image');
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

    const figureBox = () => {
        vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockReturnValue(
            { left: 0, top: 0, width: 1700, height: 1275, right: 1700, bottom: 1275 } as DOMRect);
    };
    const drawOn = (name: string, from: [number, number], to: [number, number]) => {
        const panel = screen.getByRole('button', { name });
        const svg = (panel as unknown as SVGElement).ownerSVGElement!;
        fireEvent.pointerDown(panel, { button: 0, clientX: from[0], clientY: from[1] });
        fireEvent.pointerMove(svg, { clientX: to[0], clientY: to[1] });
        fireEvent.pointerUp(svg, { clientX: to[0], clientY: to[1] });
    };

    it('draws an arrow, explains it in the caption and deletes it', async () => {
        figureBox();
        await start();
        add('one.png');
        await screen.findByRole('button', { name: 'Panel A: one.png' });
        fireEvent.click(screen.getByRole('button', { name: 'Arrow' }));
        drawOn('Panel A: one.png', [100, 100], [600, 500]);
        fireEvent.change(screen.getByLabelText('Meaning'), { target: { value: 'gills' } });
        tab(/^Caption/);
        expect(screen.getByRole('region', { name: 'Caption' }).textContent).toContain('arrows, gills (A)');
        tab('Design');
        fireEvent.click(screen.getByRole('button', { name: 'Delete annotation' }));
        expect(screen.queryByLabelText('Meaning')).toBeNull();
    });

    it('calibrates an image and adds a scale bar', async () => {
        figureBox();
        await start();
        add('one.png');
        await screen.findByRole('button', { name: 'Panel A: one.png' });
        fireEvent.click(screen.getByRole('button', { name: 'Calibrate' }));
        drawOn('Panel A: one.png', [0, 600], [850, 600]); // half of the 400 px wide image
        fireEvent.change(screen.getByLabelText('Length of the drawn line'), { target: { value: '10' } });
        fireEvent.click(screen.getByRole('button', { name: 'Set calibration' }));
        fireEvent.click(screen.getByRole('button', { name: 'Add scale bar' }));
        tab(/^Caption/);
        expect(screen.getByRole('region', { name: 'Caption' }).textContent).toContain('Scale bars: 2 mm (A).');
    });

    it('lists print problems and lets them follow the profile', async () => {
        await start();
        add('one.png');
        await screen.findByRole('button', { name: 'Panel A: one.png' });
        // 400 px across 170 mm is far below print resolution.
        tab(/^Caption/);
        expect(screen.getByRole('region', { name: 'Caption' }).textContent).toContain('A: 60 DPI at print size (minimum 300)');
        tab('Design');
        fireEvent.change(screen.getByLabelText('Profile'), { target: { value: 'archaeology' } });
        tab(/^Caption/);
        expect(screen.getByRole('region', { name: 'Caption' }).textContent).toContain('A: no scale bar');
    });

    it('keeps a change made just before closing the tab', async () => {
        await start();
        add('one.png');
        await screen.findByRole('button', { name: 'Panel A: one.png' });
        fireEvent.click(screen.getByRole('button', { name: 'Close Untitled' }));
        fireEvent.click(await screen.findByRole('button', { name: /^Open Untitled/ }));
        await screen.findByRole('button', { name: 'Panel A: one.png' });
    });

    it('lists projects on the home screen, filters them and deletes one', async () => {
        window.confirm = vi.fn(() => true);
        await start();
        fireEvent.change(screen.getByLabelText('Project name'), { target: { value: 'Mushrooms' } });
        await screen.findByText('Saved in this browser');
        fireEvent.click(screen.getByRole('button', { name: 'Home' }));
        await screen.findByRole('button', { name: 'Open Mushrooms' });
        fireEvent.change(screen.getByLabelText('Search projects'), { target: { value: 'zzz' } });
        expect(screen.queryByRole('button', { name: 'Open Mushrooms' })).toBeNull();
        fireEvent.change(screen.getByLabelText('Search projects'), { target: { value: 'mush' } });
        fireEvent.click(screen.getByRole('button', { name: 'Delete Mushrooms' }));
        await waitFor(() => expect(screen.queryByRole('button', { name: 'Open Mushrooms' })).toBeNull());
        expect(screen.queryByRole('tab', { name: 'Mushrooms' })).toBeNull();
    });

    it('reuses a project image as a new panel from Assets', async () => {
        await start();
        add('one.png');
        await screen.findByRole('button', { name: 'Panel A: one.png' });
        tab('Assets');
        fireEvent.click(screen.getByRole('button', { name: 'Add one.png to figure' }));
        expect(panels()).toEqual(['Panel A: one.png', 'Panel B: one.png']);
    });

    it('picks a colour inside the panel, by swatch or hex code', async () => {
        await start();
        const open = () => screen.getByRole('button', { name: /^Letter box/ });
        fireEvent.click(open());
        fireEvent.click(screen.getByRole('button', { name: 'Use #d55e00' }));
        expect(open().getAttribute('aria-label')).toBe('Letter box #d55e00');
        const hex = screen.getByLabelText('Letter box hex code');
        fireEvent.change(hex, { target: { value: '12ab' } });
        expect(open().getAttribute('aria-label')).toBe('Letter box #d55e00'); // unfinished codes are ignored
        fireEvent.change(hex, { target: { value: '#12AB34' } });
        expect(open().getAttribute('aria-label')).toBe('Letter box #12ab34');

        // The field is re-created for each new value.
        fireEvent.change(screen.getByLabelText('Letter box hex code'), { target: { value: '#ff0000' } });
        fireEvent.change(screen.getByLabelText('Letter box hue'), { target: { value: '120' } });
        expect(open().getAttribute('aria-label')).toBe('Letter box #00ff00');
        fireEvent.keyDown(screen.getByRole('group', { name: /Letter box saturation and brightness/ }), { key: 'ArrowDown' });
        expect(open().getAttribute('aria-label')).toBe('Letter box #00fa00');
        fireEvent.change(screen.getByLabelText('Letter box blue'), { target: { value: '255' } });
        expect(open().getAttribute('aria-label')).toBe('Letter box #00faff');
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByRole('dialog', { name: 'Letter box' })).toBeNull();
    });

    it('switches between light and dark and remembers the choice', async () => {
        localStorage.clear();
        vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: false } as MediaQueryList); // a dark system
        await start();
        expect(document.documentElement.dataset.theme).toBe('dark');
        fireEvent.click(screen.getByRole('button', { name: 'Use light theme' }));
        expect(document.documentElement.dataset.theme).toBe('light');
        cleanup();
        render(<App />);
        expect(document.documentElement.dataset.theme).toBe('light');
        expect(screen.getByRole('button', { name: 'Use dark theme' })).toBeTruthy();
    });

    it('edits the appearance of marks with CSS and reports mistakes', async () => {
        await start();
        add('one.png');
        await screen.findByRole('button', { name: 'Panel A: one.png' });
        fireEvent.click(screen.getByRole('button', { name: 'Appearance settings' }));
        const css = screen.getByLabelText('Style sheet') as HTMLTextAreaElement;
        fireEvent.change(css, { target: { value: 'box { colour: red }' } });
        expect(screen.getByRole('dialog', { name: 'Appearance' }).textContent).toContain('box: "colour" does not apply');
        fireEvent.click(screen.getByRole('button', { name: 'Strong' }));
        expect(css.value).toContain('stroke-width: 1.5pt');
        fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
        expect(css.value).not.toContain('stroke-width: 1.5pt');
        fireEvent.click(screen.getByRole('button', { name: 'Close appearance' }));
        expect(screen.queryByRole('dialog', { name: 'Appearance' })).toBeNull();
    });

    it('applies global preferences to new projects and added images', async () => {
        localStorage.clear();
        render(<App />);
        fireEvent.click(await screen.findByRole('button', { name: 'Settings' }));
        const dialog = screen.getByRole('dialog', { name: 'Preferences' });
        fireEvent.change(screen.getByLabelText('Profile for new projects'), { target: { value: 'ethnobiology' } });
        fireEvent.change(screen.getByLabelText('Default export format'), { target: { value: 'PDF' } });
        fireEvent.change(screen.getByLabelText('Photographer'), { target: { value: 'M. Pakula' } });
        fireEvent.click(screen.getByLabelText('Rulers on the canvas'));
        fireEvent.keyDown(dialog, { key: 'Escape' });
        expect(screen.queryByRole('dialog', { name: 'Preferences' })).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'New project' }));
        await screen.findByText('Not saved yet');
        expect((screen.getByLabelText('Export format') as HTMLSelectElement).value).toBe('PDF');
        expect(document.querySelector('.ruler')).toBeNull();
        add('one.png');
        await screen.findByRole('button', { name: 'Panel A: one.png' });
        fireEvent.click(screen.getByRole('button', { name: 'Panel A: one.png' }));
        tab('Image');
        expect((screen.getByLabelText(/^Photographer/) as HTMLInputElement).value).toBe('M. Pakula');
        localStorage.clear();
    });
});
