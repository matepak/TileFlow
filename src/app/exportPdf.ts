import fontkit from '@pdf-lib/fontkit';
import {
    clip, endPath, LineJoinStyle, PDFDocument, popGraphicsState, pushGraphicsState, rectangle, rgb,
    setLineJoin, setLineWidth, setStrokingColor, setTextRenderingMode, TextRenderingMode, type PDFFont, type PDFPage,
} from 'pdf-lib';
import type { Halo, Point, Shape } from '../figure/annotations';
import { splitAlpha } from '../figure/color';
import type { Scene } from '../figure/compose';
import type { FigureStyle, Rect } from '../figure/types';

/** Alpha is passed separately; see `alphaOf`. */
const color = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    return rgb(r, g, b);
};

const alphaOf = (hex: string) => splitAlpha(hex)[1];

const MM = 72 / 25.4;

interface Paint {
    halo?: Halo;
    opacity?: number;
    dash?: number[];
}

/** Draws the scene in millimetres, with y pointing down, onto a PDF page. */
const painter = (page: PDFPage, font: PDFFont) => {
    const height = page.getHeight();
    const place = ({ x, y, width, height: h }: Rect) =>
        ({ x: x * MM, y: height - (y + h) * MM, width: width * MM, height: h * MM });

    const path = (points: Point[], close: boolean) =>
        points.map((p, i) => `${i ? 'L' : 'M'} ${p.x} ${p.y}`).join(' ') + (close ? ' Z' : '');

    const svg = (d: string, options: Parameters<PDFPage['drawSvgPath']>[1]) =>
        page.drawSvgPath(d, { x: 0, y: height, scale: MM, ...options });

    const outline = (d: string, hex: string, width: number, { halo, opacity = 1, dash }: Paint) => {
        page.pushOperators(pushGraphicsState(), setLineJoin(LineJoinStyle.Round));
        // drawSvgPath scales the line width but not the dash pattern.
        const borderDashArray = dash?.map(length => length * MM);
        if (halo) {
            svg(d, { borderColor: color(halo.color), borderWidth: width + halo.width * 2, borderOpacity: halo.opacity * opacity, borderDashArray });
        }
        if (width > 0) svg(d, { borderColor: color(hex), borderWidth: width, borderOpacity: alphaOf(hex) * opacity, borderDashArray });
        page.pushOperators(popGraphicsState());
    };

    const text = (at: Point, content: string, size: number, fill: string, { halo, opacity = 1 }: Paint = {}) => {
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
                setLineWidth(halo.width * 2 * MM), setStrokingColor(color(halo.color)),
            );
            page.drawText(content, { ...options, color: color(halo.color), opacity: halo.opacity * opacity });
            page.pushOperators(popGraphicsState());
        }
        page.drawText(content, { ...options, color: color(fill), opacity: alphaOf(fill) * opacity });
    };

    const shape = (s: Exclude<Shape, { kind: 'image' }>) => {
        const area = (d: string, fill: string, amount = 1) =>
            svg(d, { color: color(fill), opacity: alphaOf(fill) * amount * (s.opacity ?? 1), borderWidth: 0 });
        if (s.kind === 'text') text(s.at, s.text, s.size, s.color, s);
        else if (s.kind === 'line') outline(path(s.points, false), s.color, s.width, s);
        else if (s.kind === 'ellipse') {
            const { center: { x, y }, rx, ry } = s;
            const d = `M ${x - rx} ${y} A ${rx} ${ry} 0 1 0 ${x + rx} ${y} A ${rx} ${ry} 0 1 0 ${x - rx} ${y} Z`;
            if (s.fill) area(d, s.fill, s.fillOpacity);
            outline(d, s.color, s.width, s);
        } else {
            const d = path(s.points, true);
            if (s.stroke) {
                if (s.fill) area(d, s.fill, s.fillOpacity);
                outline(d, s.stroke, s.width, s);
            } else if (s.fill) {
                outline(d, s.fill, 0, s);
                area(d, s.fill, s.fillOpacity);
            }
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
            page.drawRectangle({ ...place(box), color: color(style.letterBackground), opacity: alphaOf(style.letterBackground) });
            text({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, letter, fontSize, style.letterColor);
        }
    }
    return document.save();
};
