/** LZW as TIFF defines it: most significant bit first, code width grows one code early. */
const lzw = (data: Uint8Array): Uint8Array => {
    const out: number[] = [];
    let buffer = 0;
    let bits = 0;
    let width = 9;
    let next = 258;
    let table = new Map<number, number>();
    const emit = (code: number) => {
        buffer = (buffer << width) | code;
        bits += width;
        while (bits >= 8) {
            bits -= 8;
            out.push((buffer >>> bits) & 0xff);
        }
        buffer &= (1 << bits) - 1;
    };

    emit(256);
    let prefix = data[0];
    for (let i = 1; i < data.length; i++) {
        const key = prefix * 256 + data[i];
        const code = table.get(key);
        if (code !== undefined) {
            prefix = code;
            continue;
        }
        emit(prefix);
        table.set(key, next++);
        prefix = data[i];
        if (next === 4094) {
            emit(256);
            table = new Map();
            next = 258;
            width = 9;
        } else if (next > (1 << width) - 1) width++;
    }
    emit(prefix);
    if (++next > (1 << width) - 1 && width < 12) width++;
    emit(257);
    if (bits > 0) out.push((buffer << (8 - bits)) & 0xff);
    return Uint8Array.from(out);
};

/** RGB, LZW with horizontal differencing, resolution in dots per inch. */
export const encodeTiff = (
    rgba: Uint8ClampedArray,
    width: number,
    height: number,
    dpi: number
): Uint8Array<ArrayBuffer> => {
    const rowsPerStrip = 64;
    const strips: Uint8Array[] = [];
    for (let top = 0; top < height; top += rowsPerStrip) {
        const rows = Math.min(rowsPerStrip, height - top);
        const raw = new Uint8Array(rows * width * 3);
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < width; x++) {
                const from = ((top + y) * width + x) * 4;
                for (let c = 0; c < 3; c++) {
                    const left = x ? rgba[from - 4 + c] : 0;
                    raw[(y * width + x) * 3 + c] = rgba[from + c] - left;
                }
            }
        }
        strips.push(lzw(raw));
    }

    const entries = 14;
    const ifdSize = 2 + entries * 12 + 4;
    const extra = 8 + ifdSize; // values too large for an entry follow the directory
    const bitsAt = extra;
    const xAt = bitsAt + 6;
    const yAt = xAt + 8;
    const offsetsAt = yAt + 8;
    const countsAt = offsetsAt + strips.length * 4;
    const dataAt = countsAt + strips.length * 4;

    const file = new Uint8Array(dataAt + strips.reduce((sum, s) => sum + s.length, 0));
    const view = new DataView(file.buffer);
    file.set([0x49, 0x49, 42, 0]);
    view.setUint32(4, 8, true);
    view.setUint16(8, entries, true);

    let at = 10;
    const entry = (tag: number, type: 3 | 4 | 5, count: number, value: number) => {
        view.setUint16(at, tag, true);
        view.setUint16(at + 2, type, true);
        view.setUint32(at + 4, count, true);
        if (type === 3 && count === 1) view.setUint16(at + 8, value, true);
        else view.setUint32(at + 8, value, true);
        at += 12;
    };
    const single = strips.length === 1;
    entry(256, 4, 1, width);
    entry(257, 4, 1, height);
    entry(258, 3, 3, bitsAt);
    entry(259, 3, 1, 5);
    entry(262, 3, 1, 2);
    entry(273, 4, strips.length, single ? dataAt : offsetsAt);
    entry(277, 3, 1, 3);
    entry(278, 4, 1, rowsPerStrip);
    entry(279, 4, strips.length, single ? strips[0].length : countsAt);
    entry(282, 5, 1, xAt);
    entry(283, 5, 1, yAt);
    entry(284, 3, 1, 1);
    entry(296, 3, 1, 2);
    entry(317, 3, 1, 2);

    [8, 8, 8].forEach((bits, i) => view.setUint16(bitsAt + i * 2, bits, true));
    for (const offset of [xAt, yAt]) {
        view.setUint32(offset, dpi, true);
        view.setUint32(offset + 4, 1, true);
    }
    let position = dataAt;
    strips.forEach((strip, i) => {
        view.setUint32(offsetsAt + i * 4, position, true);
        view.setUint32(countsAt + i * 4, strip.length, true);
        file.set(strip, position);
        position += strip.length;
    });
    return file;
};
