import Draggabilly from 'draggabilly';
import Packery from 'packery';
import { useEffect, useRef, type RefObject } from 'react';

interface Options {
    containerRef: RefObject<HTMLDivElement | null>;
    /** Changes whenever the set, order or width of the items changes. */
    layoutKey: string;
    gutter: number;
    draggable: boolean;
    onReorder: (ids: number[]) => void;
}

const usePackery = ({ containerRef, layoutKey, gutter, draggable, onReorder }: Options) => {
    const reorderRef = useRef(onReorder);
    useEffect(() => {
        reorderRef.current = onReorder;
    }, [onReorder]);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const packery = new Packery(container, {
            itemSelector: '.gallery-item',
            columnWidth: '.gallery-item',
            gutter,
            percentPosition: true,
            transitionDuration: '0.2s',
        });

        const draggies = draggable
            ? packery.getItemElements().map(element => {
                const draggie = new Draggabilly(element);
                packery.bindDraggabillyEvents(draggie);
                return draggie;
            })
            : [];
        packery.on('dragItemPositioned', () => {
            reorderRef.current(packery.getItemElements().map(element => Number(element.dataset.id)));
        });

        return () => {
            draggies.forEach(draggie => draggie.destroy());
            packery.destroy();
        };
    }, [containerRef, layoutKey, gutter, draggable]);
};

export default usePackery;
