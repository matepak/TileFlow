import { composeFigure } from '../figure/compose';
import type { Assets, Project } from '../figure/types';
import { measureText } from './measureText';
import { renderCanvas } from './renderPng';

/** A small picture of the first figure, with its masks applied, for the home screen. */
export const makeThumbnail = async (project: Project, assets: Assets): Promise<string | null> => {
    const figure = project.figures.find(f => f.layout);
    // An emptied project must not keep showing its old picture.
    if (!figure) return '';
    const scene = composeFigure(figure, assets, measureText, project);
    if (!scene || !document.createElement('canvas').getContext('2d')) return null;
    // Just enough pixels for a card, whatever the figure's own width and DPI are.
    const dpi = Math.round(360 / (scene.width / 25.4));
    const urls = Object.fromEntries(Object.values(figure.panels).map(
        p => [p.assetId, URL.createObjectURL(assets[p.assetId].blob)]));
    try {
        const canvas = await renderCanvas(scene, { ...figure.style, dpi }, urls);
        return canvas.toDataURL('image/jpeg', 0.8);
    } finally {
        Object.values(urls).forEach(url => URL.revokeObjectURL(url));
    }
};
