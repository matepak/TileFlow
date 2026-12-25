import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import ImageGallery from '../ImageGallery';

class FakeResizeObserver {
    constructor(private cb: ResizeObserverCallback) {}
    observe() { this.cb([{ contentRect: { width: 1000 } } as ResizeObserverEntry], this as unknown as ResizeObserver); }
    disconnect() {}
    unobserve() {}
}
class FakeImage {
    width = 400; height = 300;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_: string) { queueMicrotask(() => this.onload?.()); }
}
const revoke = vi.fn();

beforeAll(() => {
    let n = 0;
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    vi.stubGlobal('Image', FakeImage);
    URL.createObjectURL = () => `blob:${++n}`;
    URL.revokeObjectURL = revoke;
});
afterEach(() => { cleanup(); revoke.mockClear(); });

const upload = async (...names: string[]) => {
    const view = render(<ImageGallery />);
    const input = view.container.querySelector('input[type=file]')!;
    fireEvent.change(input, { target: { files: names.map(n => new File(['x'], n, { type: 'image/png' })) } });
    await waitFor(() => expect(view.container.querySelectorAll('.image-container')).toHaveLength(names.length));
    return view;
};
const order = () => screen.getAllByRole('img').map(i => i.getAttribute('alt')).filter(a => a?.endsWith('.png'));

describe('ImageGallery', () => {
    it('re-sorts after a label edit is committed', async () => {
        await upload('a.png', 'b.png');
        const input = screen.getByLabelText('Label for a.png');
        fireEvent.change(input, { target: { value: 'zzz' } });
        expect(order()).toEqual(['a.png', 'b.png']); // not while typing
        fireEvent.blur(input);
        expect(order()).toEqual(['b.png', 'a.png']);
    });

    it('releases the blob URL of a removed image', async () => {
        await upload('a.png', 'b.png');
        const src = screen.getByRole('img', { name: 'a.png' }).getAttribute('src');
        fireEvent.click(screen.getByLabelText('Remove a.png'));
        expect(revoke).toHaveBeenCalledWith(src);
        expect(order()).toEqual(['b.png']);
    });

    it('releases remaining blob URLs on unmount', async () => {
        const view = await upload('a.png');
        view.unmount();
        expect(revoke).toHaveBeenCalledTimes(1);
    });
});
