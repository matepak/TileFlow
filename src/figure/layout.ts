import type { LayoutNode, Rect } from './types';

/** Height of a node as a function of its width: height = a * width + b. */
interface Size {
    node: LayoutNode;
    a: number;
    b: number;
    children: Size[];
}

const measure = (node: LayoutNode, aspectOf: (id: string) => number, gap: number): Size => {
    if (node.type === 'panel') return { node, a: 1 / aspectOf(node.id), b: 0, children: [] };
    const children = node.children.map(child => measure(child, aspectOf, gap));
    const gaps = gap * (children.length - 1);
    const sum = (value: (size: Size) => number) => children.reduce((total, size) => total + value(size), 0);
    if (node.type === 'column') {
        return { node, children, a: sum(s => s.a), b: sum(s => s.b) + gaps };
    }
    // Shared height h: the widths (h - b) / a add up to the width minus the gaps.
    const a = 1 / sum(s => 1 / s.a);
    return { node, children, a, b: a * (sum(s => s.b / s.a) - gaps) };
};

export const layoutTree = (
    root: LayoutNode,
    aspectOf: (id: string) => number,
    width: number,
    gap: number
): { rects: Record<string, Rect>; height: number } | null => {
    const rects: Record<string, Rect> = {};
    let fits = true;

    const place = (size: Size, x: number, y: number, w: number) => {
        const height = size.a * w + size.b;
        if (!(w > 0 && height > 0)) fits = false;
        const { node } = size;
        if (node.type === 'panel') {
            rects[node.id] = { x, y, width: w, height };
            return;
        }
        for (const child of size.children) {
            if (node.type === 'row') {
                const childWidth = (height - child.b) / child.a;
                place(child, x, y, childWidth);
                x += childWidth + gap;
            } else {
                place(child, x, y, w);
                y += child.a * w + child.b + gap;
            }
        }
    };

    const size = measure(root, aspectOf, gap);
    place(size, 0, 0, width);
    return fits ? { rects, height: size.a * width + size.b } : null;
};
