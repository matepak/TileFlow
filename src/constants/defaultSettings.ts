import type { LayoutSettings } from '../types';

export const defaultLayoutSettings: LayoutSettings = {
    rowHeight: 200,
    imageSpacing: 4,
    containerPadding: 12,
    lastRowBehavior: 'justify',
    preventUpscaling: true,
    backgroundColor: '#ffffff',
    forceImagesPerRow: { enabled: false, count: 3 },
    sorting: { type: 'label', direction: 'asc' },
    labels: {
        enabled: true,
        fontSize: 12,
        fontColor: '#ffffff',
        backgroundColor: '#000000',
        backgroundOpacity: 0.7,
        padding: 6,
    },
    export: { dpi: 300, widthMm: 170 },
};

export const LABEL_FONT_FAMILY = 'Arial, Helvetica, sans-serif';
export const LABEL_LINE_HEIGHT = 1.2;
