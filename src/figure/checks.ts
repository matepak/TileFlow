import { effectiveDpi, type Scene } from './compose';
import type { Issue } from './caption';
import type { Profile } from './profile';
import type { Figure } from './types';

/** Print-size checks on the composed figure. */
export const checkScene = (scene: Scene, figure: Figure, profile: Profile): Issue[] => {
    const issues: Issue[] = [];
    const quality = (message: string) => issues.push({ kind: 'quality', message });
    const { minDpi, maxHeightMm, minTextPt } = profile.limits;
    if (scene.panels.length === 0) return issues;

    scene.panels.forEach((panel, index) => {
        const name = panel.letter?.text || `Panel ${index + 1}`;
        const images = [
            { label: name, source: panel.source, width: panel.rect.width },
            ...panel.shapes.flatMap(s => (s.kind === 'image' ? [{ label: `${name} inset`, source: s.source, width: s.rect.width }] : [])),
        ];
        for (const { label, source, width } of images) {
            const dpi = effectiveDpi(source, width);
            if (dpi < minDpi) quality(`${label}: ${dpi} DPI at print size (minimum ${minDpi})`);
        }
        if (profile.requireScale && !panel.shapes.some(s => s.id === 'scale-bar')) quality(`${name}: no scale bar`);
    });

    if (maxHeightMm && scene.height > maxHeightMm) {
        quality(`Height is ${Math.round(scene.height)} mm (limit ${maxHeightMm} mm)`);
    }
    const sizes = scene.panels.flatMap(p => p.shapes.flatMap(s => (s.kind === 'text' ? [(s.size * 72) / 25.4] : [])));
    const smallest = Math.round(Math.min(figure.style.letterSizePt, ...sizes) * 10) / 10;
    if (smallest < minTextPt) quality(`Text is ${smallest} pt (minimum ${minTextPt} pt)`);
    if (figure.style.widthMm !== profile.style.widthMm) {
        quality(`Width is ${figure.style.widthMm} mm; the profile expects ${profile.style.widthMm} mm`);
    }
    return issues;
};
