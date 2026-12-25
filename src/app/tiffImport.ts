import UTIF from 'utif2';

export interface DecodedTiff {
    rgba: Uint8ClampedArray<ArrayBuffer>;
    width: number;
    height: number;
    pages: number;
}

export const isTiff = (file: File): boolean => /\.tiff?$/i.test(file.name) || file.type === 'image/tiff';

export const decodeTiff = (buffer: ArrayBuffer): DecodedTiff => {
    const pages = UTIF.decode(buffer);
    const [first] = pages;
    UTIF.decodeImage(buffer, first);
    const { width, height } = first;
    if (!(width > 0 && height > 0)) throw new Error('Unreadable TIFF');
    const rgba = new Uint8ClampedArray(UTIF.toRGBA8(first));
    return { rgba, width, height, pages: pages.length };
};

/** Browsers cannot show TIFF, so the app works from a PNG copy and keeps the original. */
export const tiffToPng = async (file: File) => {
    const { rgba, width, height, pages } = decodeTiff(await file.arrayBuffer());
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not available');
    ctx.putImageData(new ImageData(rgba, width, height), 0, 0);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('The image is too large for this browser');
    return { blob, width, height, pages };
};
