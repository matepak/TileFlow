import type { Halo, Shape } from '../figure/annotations';
import { FONT_FAMILY } from '../figure/compose';

/** Canvas twin of Shapes.tsx. The context is scaled so that units are millimetres. */
export const drawShape = (ctx: CanvasRenderingContext2D, shape: Shape, image: CanvasImageSource, scale: number) => {
    ctx.save();
    ctx.lineJoin = 'round';

    if (shape.kind === 'image') {
        const { source, rect } = shape;
        ctx.drawImage(image, source.x, source.y, source.width, source.height, rect.x, rect.y, rect.width, rect.height);
        ctx.restore();
        return;
    }

    const opacity = shape.opacity ?? 1;
    const stroke = (color: string, width: number, halo?: Halo) => {
        ctx.setLineDash(shape.dash ?? []);
        if (halo) {
            ctx.globalAlpha = halo.opacity * opacity;
            ctx.strokeStyle = halo.color;
            ctx.lineWidth = width + halo.width * 2;
            ctx.stroke();
        }
        if (width > 0) {
            ctx.globalAlpha = opacity;
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.stroke();
        }
    };
    const fill = (color: string, alpha = 1) => {
        ctx.globalAlpha = alpha * opacity;
        ctx.fillStyle = color;
        ctx.fill();
    };

    if (shape.kind === 'text') {
        // Device pixels: browsers round or clamp font sizes of a few units.
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.font = `bold ${shape.size * scale}px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (shape.halo) {
            ctx.globalAlpha = shape.halo.opacity * opacity;
            ctx.strokeStyle = shape.halo.color;
            ctx.lineWidth = shape.halo.width * 2 * scale;
            ctx.strokeText(shape.text, shape.at.x * scale, shape.at.y * scale);
        }
        ctx.globalAlpha = opacity;
        ctx.fillStyle = shape.color;
        ctx.fillText(shape.text, shape.at.x * scale, shape.at.y * scale);
    } else if (shape.kind === 'ellipse') {
        ctx.beginPath();
        ctx.ellipse(shape.center.x, shape.center.y, shape.rx, shape.ry, 0, 0, Math.PI * 2);
        if (shape.fill) fill(shape.fill, shape.fillOpacity);
        stroke(shape.color, shape.width, shape.halo);
    } else {
        ctx.beginPath();
        shape.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        if (shape.kind === 'line') {
            stroke(shape.color, shape.width, shape.halo);
        } else {
            ctx.closePath();
            if (shape.stroke) {
                if (shape.fill) fill(shape.fill, shape.fillOpacity);
                stroke(shape.stroke, shape.width, shape.halo);
            } else if (shape.fill) {
                // Head of an arrow or north pointer: the halo goes under the fill.
                stroke(shape.fill, 0, shape.halo);
                fill(shape.fill, shape.fillOpacity);
            }
        }
    }
    ctx.restore();
};
