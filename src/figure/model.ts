import { defaultCrop, newId, type Direction, type Figure, type LayoutNode, type Panel } from './types';

export type Zone = 'left' | 'right' | 'top' | 'bottom' | 'center';
export const templates = ['row', 'grid', 'large-left', 'large-top'] as const;
export type Template = (typeof templates)[number];

const leaf = (id: string): LayoutNode => ({ type: 'panel', id });

/** Removes empty and single-child splits and merges splits nested in the same direction. */
const normalize = (node: LayoutNode): LayoutNode | null => {
    if (node.type === 'panel') return node;
    const children = node.children.flatMap(child => {
        const result = normalize(child);
        if (!result) return [];
        return result.type === node.type ? result.children : [result];
    });
    if (children.length === 0) return null;
    return children.length === 1 ? children[0] : { type: node.type, children };
};

const split = (type: Direction, children: LayoutNode[]): LayoutNode => normalize({ type, children })!;

const replace = (node: LayoutNode, id: string, by: (leafNode: LayoutNode) => LayoutNode): LayoutNode =>
    node.type === 'panel'
        ? node.id === id ? by(node) : node
        : { type: node.type, children: node.children.map(child => replace(child, id, by)) };

/** Panel ids in reading order; letters follow this. */
export const panelOrder = (node: LayoutNode | null): string[] => {
    if (!node) return [];
    return node.type === 'panel' ? [node.id] : node.children.flatMap(panelOrder);
};

const grid = (ids: string[]): LayoutNode => {
    const columns = Math.ceil(Math.sqrt(ids.length));
    const rows: LayoutNode[] = [];
    for (let i = 0; i < ids.length; i += columns) rows.push(split('row', ids.slice(i, i + columns).map(leaf)));
    return split('column', rows);
};

export const addPanels = (figure: Figure, assetIds: string[]): Figure => {
    if (assetIds.length === 0) return figure;
    const added: [string, Panel][] = assetIds.map(assetId => [newId(), { assetId, crop: defaultCrop }]);
    const ids = added.map(([id]) => id);
    const layout = figure.layout
        ? split('column', [figure.layout, split('row', ids.map(leaf))])
        : grid(ids);
    return { ...figure, layout, panels: { ...figure.panels, ...Object.fromEntries(added) } };
};

const without = (node: LayoutNode, id: string): LayoutNode =>
    node.type === 'panel'
        ? node.id === id ? { type: 'row', children: [] } : node
        : { type: node.type, children: node.children.map(child => without(child, id)) };

export const removePanel = (figure: Figure, id: string): Figure => {
    if (!figure.layout || !figure.panels[id]) return figure;
    const panels = { ...figure.panels };
    delete panels[id];
    return { ...figure, panels, layout: normalize(without(figure.layout, id)) };
};

export const movePanel = (figure: Figure, id: string, targetId: string, zone: Zone): Figure => {
    if (!figure.layout || id === targetId || !figure.panels[id] || !figure.panels[targetId]) return figure;

    if (zone === 'center') {
        const panels = { ...figure.panels, [id]: figure.panels[targetId], [targetId]: figure.panels[id] };
        return { ...figure, panels };
    }

    const direction: Direction = zone === 'left' || zone === 'right' ? 'row' : 'column';
    const before = zone === 'left' || zone === 'top';
    const rest = normalize(without(figure.layout, id))!;
    const layout = replace(rest, targetId, target => ({
        type: direction,
        children: before ? [leaf(id), target] : [target, leaf(id)],
    }));
    return { ...figure, layout: normalize(layout) };
};

export const applyTemplate = (figure: Figure, template: Template): Figure => {
    const ids = panelOrder(figure.layout);
    if (ids.length === 0) return figure;
    const [first, ...others] = ids;
    const build = {
        row: () => split('row', ids.map(leaf)),
        grid: () => grid(ids),
        'large-left': () => split('row', [leaf(first), split('column', others.map(leaf))]),
        'large-top': () => split('column', [leaf(first), split('row', others.map(leaf))]),
    };
    return { ...figure, layout: build[template]() };
};
