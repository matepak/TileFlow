import { describe, expect, it } from 'vitest';
import { colorName, haloFor } from '../annotations';
import { buildCaption, checkFigure, toPlain } from '../caption';
import { splitAlpha, withAlpha } from '../color';
import { composeFigure } from '../compose';
import { addPanels, panelOrder } from '../model';
import { builtInProfiles } from '../profile';
import { readProjectFile, writeProjectFile } from '../projectFile';
import { createFigure, createProject, defaultCrop, type Asset, type Figure } from '../types';
import { toSvg } from '../vector';

const assets: Record<string, Asset> = { a: { id: 'a', name: 'a.png', width: 1000, height: 500, blob: new Blob(['x']) } };
const base = addPanels(createFigure('Fig. 1'), ['a']);
const [id] = panelOrder(base.layout);
const points = [{ x: 100, y: 100 }, { x: 600, y: 300 }];
const figure: Figure = {
    ...base,
    style: { ...base.style, letterBackground: '#00000080' },
    panels: {
        [id]: {
            assetId: 'a', crop: defaultCrop,
            annotations: [
                { id: 'arrow', type: 'arrow', color: '#ff00ff80', meaning: 'spot', points },
                { id: 'text', type: 'text', color: 'white', meaning: '', text: 'hy', background: '#112233cc', points },
            ],
            inset: { region: { x: 0, y: 0, width: 100, height: 100 }, corner: 'top-right', size: 0.3, color: '#ff0000' },
        },
    },
};
const scene = composeFigure(figure, assets, (t, size) => t.length * size * 0.6)!;
const shapes = (shapeId: string) => scene.panels[0].shapes.filter(s => s.id === shapeId);

describe('colours with transparency', () => {
    it('splits and joins alpha', () => {
        expect(splitAlpha('#ff000080')).toEqual(['#ff0000', 128 / 255]);
        expect(splitAlpha('#ff0000')).toEqual(['#ff0000', 1]);
        expect(withAlpha('#ff0000', 0.5)).toBe('#ff000080');
        expect(withAlpha('#ff0000', 1)).toBe('#ff0000');
    });
    it('picks a contrasting halo and a name for any colour', () => {
        expect([haloFor('#000000'), haloFor('#0072b2'), haloFor('#1a1a40'), haloFor('#d55e00'), haloFor('#ffee00')])
            .toEqual(['#ffffff', '#ffffff', '#ffffff', '#000000', '#000000']);
        expect(['yellow', '#f0e442', '#ff00ff80', '#7a4a10', '#101010', '#999999'].map(colorName))
            .toEqual(['yellow', 'yellow', 'pink', 'brown', 'black', 'grey']);
    });
    it('draws custom colours, fading the halo with them, and a box behind text', () => {
        const [line] = shapes('arrow');
        expect(line).toMatchObject({ color: '#ff00ff80' });
        expect((line as { halo: { opacity: number } }).halo.opacity).toBeCloseTo(0.55 * (128 / 255));
        const [box, text] = shapes('text');
        expect(box).toMatchObject({ kind: 'polygon', fill: '#112233cc', width: 0 });
        expect(text).toMatchObject({ kind: 'text', halo: undefined });
        expect(shapes('inset-frame')[0]).toMatchObject({ stroke: '#ff0000' });
    });
    it('writes SVG with separate opacities, which every editor reads', () => {
        const svg = toSvg(scene, figure.style, [['data:', 'data:']]);
        expect(svg).not.toMatch(/#[0-9a-f]{8}/);
        expect(svg).toContain(`fill="#112233" fill-opacity="${204 / 255}"`);
        expect(svg).toContain(`fill="#000000" fill-opacity="${128 / 255}"`);
    });
    it('names custom colours in the legend and warns when two look alike by name', () => {
        const profile = builtInProfiles[0];
        expect(toPlain(buildCaption(figure, profile, {}))).toContain('Pink arrows, spot (A)');
        const twice: Figure = { ...figure, panels: { [id]: { ...figure.panels[id], annotations: [
            { id: '1', type: 'arrow', color: '#ff00ff', meaning: 'spot', points },
            { id: '2', type: 'arrow', color: '#ff33cc', meaning: 'ring', points },
        ] } } };
        expect(checkFigure(twice, profile, {}, [id]).map(i => i.message))
            .toContain('Different colours are all called "pink arrows" in the legend');
    });
    it('survives the project file and rejects nonsense', async () => {
        const project = { ...createProject(), figures: [figure] };
        const back = await readProjectFile(await writeProjectFile(project, assets));
        expect(back.project.figures[0].panels).toEqual(figure.panels);
        const bad = structuredClone(project);
        bad.figures[0].panels[id].annotations![0].color = 'url(x)';
        await expect(readProjectFile(await writeProjectFile(bad, assets))).rejects.toThrow('damaged');
    });
});
