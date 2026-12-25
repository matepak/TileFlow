import type { GalleryImage, LayoutSettings, Scene } from '../types';

interface Size {
    width: number;
    height: number;
}

const naturalSize = (image: GalleryImage, targetHeight: number, preventUpscaling: boolean): Size => {
    const height = preventUpscaling ? Math.min(targetHeight, image.originalHeight) : targetHeight;
    return { width: image.aspectRatio * height, height };
};

const scaleRow = (
    row: GalleryImage[],
    containerWidth: number,
    settings: LayoutSettings,
    isLastRow: boolean
): Size[] => {
    const { rowHeight, imageSpacing, preventUpscaling, lastRowBehavior } = settings;
    const sizes = row.map(image => naturalSize(image, rowHeight, preventUpscaling));
    const available = containerWidth - (row.length - 1) * imageSpacing;
    const total = sizes.reduce((sum, size) => sum + size.width, 0);

    const stretch = !isLastRow
        || lastRowBehavior === 'fill'
        || (lastRowBehavior === 'justify' && total > containerWidth * 0.7);
    if (!stretch) return sizes;

    const factor = available / total;
    return sizes.map((size, i) => {
        const image = row[i];
        const width = size.width * factor;
        if (preventUpscaling && width > image.originalWidth) {
            return { width: image.originalWidth, height: image.originalHeight };
        }
        return { width, height: size.height * factor };
    });
};

const fixedRow = (row: GalleryImage[], containerWidth: number, settings: LayoutSettings): Size[] => {
    const available = containerWidth - (row.length - 1) * settings.imageSpacing;
    const rowHeight = available / row.reduce((sum, image) => sum + image.aspectRatio, 0);
    return row.map(image => naturalSize(image, rowHeight, settings.preventUpscaling));
};

const fixedRows = (images: GalleryImage[], count: number): GalleryImage[][] => {
    const rows: GalleryImage[][] = [];
    for (let i = 0; i < images.length; i += count) rows.push(images.slice(i, i + count));
    return rows;
};

const flowRows = (images: GalleryImage[], containerWidth: number, settings: LayoutSettings): GalleryImage[][] => {
    const rows: GalleryImage[][] = [];
    let rowWidth = 0;
    for (const image of images) {
        const { width } = naturalSize(image, settings.rowHeight, settings.preventUpscaling);
        const widthWithSpacing = rowWidth + settings.imageSpacing + width;
        if (rows.length === 0 || widthWithSpacing > containerWidth) {
            rows.push([image]);
            rowWidth = width;
        } else {
            rows[rows.length - 1].push(image);
            rowWidth = widthWithSpacing;
        }
    }
    return rows;
};

export const computeRowLayout = (
    images: GalleryImage[],
    containerWidth: number,
    settings: LayoutSettings
): Scene => {
    const scene: Scene = { items: [], width: 0, height: 0 };
    if (containerWidth <= 0) return scene;

    const { enabled, count } = settings.forceImagesPerRow;
    const rows = enabled ? fixedRows(images, count) : flowRows(images, containerWidth, settings);

    let y = 0;
    rows.forEach((row, rowIndex) => {
        const sizes = enabled
            ? fixedRow(row, containerWidth, settings)
            : scaleRow(row, containerWidth, settings, rowIndex === rows.length - 1);
        let x = 0;
        row.forEach((image, i) => {
            scene.items.push({ image, x, y, ...sizes[i] });
            scene.width = Math.max(scene.width, x + sizes[i].width);
            x += sizes[i].width + settings.imageSpacing;
        });
        scene.height = y + Math.max(...sizes.map(size => size.height));
        y = scene.height + settings.imageSpacing;
    });
    return scene;
};
