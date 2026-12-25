import fontkit from '@pdf-lib/fontkit';
import {
    clip, endPath, LineJoinStyle, PDFDocument, popGraphicsState, pushGraphicsState, rectangle, rgb,
    setLineJoin, setLineWidth, setStrokingColor, setTextRenderingMode, TextRenderingMode, type PDFFont, type PDFPage,
} from 'pdf-lib';
import { haloFor, type Point, type Shape } from '../figure/annotations';
import type { Scene } from '../figure/compose';
import type { FigureStyle, Rect } from '../figure/types';

const color = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    return rgb(r, g, b);
};

const MM = 72 / 25.4;

/** Draws the scene in millimetres, with y pointing down, onto a PDF page. */
const painter = (page: PDFPage, font: PDFFont) => {
    const height = page.getHeight();
    const place = ({ x, y, width, height: h }: Rect) =>
        ({ x: x * MM, y: height - (y + h) * MM, width: width * MM, height: h * MM });

    const path = (points: Point[], close: boolean) =>
        points.map((p, i) => `${i ? 'L' : 'M'} ${p.x} ${p.y}`).join(' ') + (close ? ' Z' : '');

    const svg = (d: string, options: Parameters<PDFPage['drawSvgPath']>[1]) =>
        page.drawSvgPath(d, { x: 0, y: height, scale: MM, ...options });

    const outline = (d: string, hex: string, width: number) => {
        page.pushOperators(pushGraphicsState(), setLineJoin(LineJoinStyle.Round));
        svg(d, { borderColor: color(haloFor(hex)), borderWidth: width * 1.7 });
        svg(d, { borderColor: color(hex), borderWidth: width });
        page.pushOperators(popGraphicsState());
    };

    const text = (at: Point, content: string, size: number, fill: string, halo?: string) => {
        const points = size * MM;
        const options = {
            x: at.x * MM - font.widthOfTextAtSize(content, points) / 2,
            y: height - (at.y + size * 0.35) * MM,
            size: points,
            font,
        };
        if (halo) {
            page.pushOperators(
                pushGraphicsState(), setTextRenderingMode(TextRenderingMode.Outline), setLineJoin(LineJoinStyle.Round),
                setLineWidth(points * 0.18), setStrokingColor(color(halo)),
            );
            page.drawText(content, { ...options, color: color(halo) });
            page.pushOperators(popGraphicsState());
        }
        page.drawText(content, { ...options, color: color(fill) });
    };

    const shape = (s: Exclude<Shape, { kind: 'image' }>) => {
        if (s.kind === 'text') text(s.at, s.text, s.size, s.color, haloFor(s.color));
        else if (s.kind === 'line') outline(path(s.points, false), s.color, s.width);
        else if (s.kind === 'ellipse') {
            const { center: { x, y }, rx, ry } = s;
            outline(`M ${x - rx} ${y} A ${rx} ${ry} 0 1 0 ${x + rx} ${y} A ${rx} ${ry} 0 1 0 ${x - rx} ${y} Z`, s.color, s.width);
        } else {
            const d = path(s.points, true);
            if (s.fill) svg(d, { color: color(s.fill), opacity: s.fillOpacity ?? 1, borderWidth: 0 });
            if (s.stroke) outline(d, s.stroke, s.width);
        }
    };

    return { place, text, shape, svg };
};

export const renderPdf = async (
    scene: Scene,
    style: FigureStyle,
    rasters: Uint8Array[][],
    fontBytes: Uint8Array
): Promise<Uint8Array> => {
    const document = await PDFDocument.create();
    document.registerFontkit(fontkit);
    const font = await document.embedFont(fontBytes, { subset: true });
    const page = document.addPage([scene.width * MM, scene.height * MM]);
    const { place, text, shape } = painter(page, font);

    page.drawRectangle({ ...place({ x: 0, y: 0, width: scene.width, height: scene.height }), color: color(style.background) });

    for (const [index, panel] of scene.panels.entries()) {
        const images = await Promise.all(rasters[index].map(bytes => document.embedPng(bytes)));
        const area = place(panel.rect);
        page.pushOperators(pushGraphicsState(), rectangle(area.x, area.y, area.width, area.height), clip(), endPath());
        let next = 0;
        page.drawImage(images[next++], area);
        for (const s of panel.shapes) {
            if (s.kind === 'image') page.drawImage(images[next++], place(s.rect));
            else shape(s);
        }
        page.pushOperators(popGraphicsState());
        if (panel.letter) {
            const { box, text: letter, fontSize } = panel.letter;
            page.drawRectangle({ ...place(box), color: color(style.letterBackground) });
            text({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, letter, fontSize, style.letterColor);
        }
    }
    return document.save();
};
