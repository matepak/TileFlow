import { describe, expect, it } from 'vitest';
import { addPanels, applyTemplate, movePanel, panelOrder, removePanel } from '../model';
import { createFigure, type Figure, type LayoutNode } from '../types';

const figureWith = (n: number): Figure => addPanels(createFigure('Fig. 1'), Array.from({ length: n }, (_, i) => `asset${i}`));
const shape = (figure: Figure, node: LayoutNode | null = figure.layout): string => {
    if (!node) return '';
    if (node.type === 'panel') return figure.panels[node.id].assetId.replace('asset', '');
    return `${node.type[0]}(${node.children.map(child => shape(figure, child)).join(' ')})`;
};
const ids = (figure: Figure) => panelOrder(figure.layout);

describe('figure model', () => {
    it('arranges the first batch as a grid and adds later images below', () => {
        const figure = figureWith(4);
        expect(shape(figure)).toBe('c(r(0 1) r(2 3))');
        expect(shape(addPanels(figure, ['asset9']))).toBe('c(r(0 1) r(2 3) 9)');
    });

    it('moves a panel to a side of another and collapses empty splits', () => {
        const figure = figureWith(3); // c(r(0 1) 2)
        const [a, b, c] = ids(figure);
        expect(shape(movePanel(figure, c, a, 'left'))).toBe('r(2 0 1)');
        expect(shape(movePanel(figure, a, c, 'bottom'))).toBe('c(1 2 0)');
        expect(shape(movePanel(figure, c, b, 'bottom'))).toBe('r(0 c(1 2))');
    });

    it('swaps in the middle and ignores a drop on itself', () => {
        const figure = figureWith(3);
        const [a, , c] = ids(figure);
        expect(shape(movePanel(figure, a, c, 'center'))).toBe('c(r(2 1) 0)');
        expect(movePanel(figure, a, a, 'left')).toBe(figure);
    });

    it('removes panels down to an empty figure', () => {
        let figure = figureWith(2);
        for (const id of ids(figure)) figure = removePanel(figure, id);
        expect(figure.layout).toBeNull();
        expect(figure.panels).toEqual({});
    });

    it('applies templates keeping reading order', () => {
        const figure = figureWith(4);
        expect(shape(applyTemplate(figure, 'row'))).toBe('r(0 1 2 3)');
        expect(shape(applyTemplate(figure, 'large-left'))).toBe('r(0 c(1 2 3))');
        expect(shape(applyTemplate(figure, 'large-top'))).toBe('c(0 r(1 2 3))');
        expect(shape(applyTemplate(figure, 'grid'))).toBe('c(r(0 1) r(2 3))');
    });
});
