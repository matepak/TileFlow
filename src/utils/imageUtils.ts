export const loadImage = (src: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });

export const hexToRgba = (hex: string, opacity: number): string => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
};

/** Factor from layout pixels to output pixels for a target physical width. */
export const exportScale = (layoutWidth: number, widthMm: number, dpi: number): number =>
    Math.round((widthMm / 25.4) * dpi) / layoutWidth;

const crc32 = (bytes: Uint8Array): number => {
    let crc = 0xffffffff;
    for (const byte of bytes) {
        crc ^= byte;
        for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    return (crc ^ 0xffffffff) >>> 0;
};

/** Writes the resolution into a PNG (pHYs chunk), replacing any existing one. */
export const setPngDpi = (png: Uint8Array, dpi: number): Uint8Array<ArrayBuffer> => {
    const chunk = new Uint8Array(21);
    const view = new DataView(chunk.buffer);
    const pixelsPerMetre = Math.round(dpi / 0.0254);
    view.setUint32(0, 9);
    chunk.set([112, 72, 89, 115], 4); // "pHYs"
    view.setUint32(8, pixelsPerMetre);
    view.setUint32(12, pixelsPerMetre);
    chunk[16] = 1; // unit: metre
    view.setUint32(17, crc32(chunk.subarray(4, 17)));

    const source = new DataView(png.buffer, png.byteOffset, png.byteLength);
    const parts: Uint8Array[] = [png.subarray(0, 8)];
    for (let offset = 8; offset < png.length;) {
        const end = offset + 12 + source.getUint32(offset);
        const type = String.fromCharCode(...png.subarray(offset + 4, offset + 8));
        if (type !== 'pHYs') parts.push(png.subarray(offset, end));
        if (type === 'IHDR') parts.push(chunk);
        offset = end;
    }

    const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    parts.reduce((offset, part) => {
        out.set(part, offset);
        return offset + part.length;
    }, 0);
    return out;
};
