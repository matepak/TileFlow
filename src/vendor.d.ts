declare module 'draggabilly' {
    export default class Draggabilly {
        constructor(element: Element);
        destroy(): void;
    }
}

declare module 'packery' {
    import type Draggabilly from 'draggabilly';

    export default class Packery {
        constructor(element: Element, options: Record<string, unknown>);
        layout(): void;
        destroy(): void;
        on(event: 'dragItemPositioned', listener: () => void): void;
        bindDraggabillyEvents(draggie: Draggabilly): void;
        getItemElements(): HTMLElement[];
    }
}
