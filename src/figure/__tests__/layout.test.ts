import { describe, expect, it } from 'vitest';
import { layoutTree } from '../layout';
import type { LayoutNode } from '../types';

const p = (id: string): LayoutNode => ({ type: 'panel', id });
const row = (...children: LayoutNode[]): LayoutNode => ({ type: 'row', children });
const col = (...children: LayoutNode[]): LayoutNode => ({ type: 'column', children });
const aspects: Record<string, number> = { a: 1, b: 2, c: 1, d: 0.5 };
const lay = (node: LayoutNode, width = 100, gap = 0) => layoutTree(node, id => aspects[id], width, gap);

describe('layoutTree', () => {
    it('gives panels in a row one height and fills the width', () => {
        const { rects, height } = lay(row(p('a'), p('b')), 93, 3)!;
        expect(height).toBeCloseTo(30);
        expect(rects.b).toEqual({ x: 33, y: 0, width: 60, height: 30 });
    });

    it('fits a large panel beside a stack without gaps or distortion', () => {
        const { rects, height } = lay(row(p('a'), col(p('b'), p('c'))), 100, 2)!;
        expect(rects.a.height).toBeCloseTo(height);
        expect(rects.b.height + 2 + rects.c.height).toBeCloseTo(height);
        expect(rects.c.x + rects.c.width).toBeCloseTo(100);
        for (const id of ['a', 'b', 'c']) expect(rects[id].width / rects[id].height).toBeCloseTo(aspects[id]);
    });

    it('returns null when gaps leave no room for a panel', () => {
        expect(lay(row(p('a'), p('b'), p('c')), 10, 6)).toBeNull();
        expect(lay(row(p('d'), col(p('a'), p('c'))), 20, 15)).toBeNull();
    });
});
