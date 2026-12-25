import { haloFor, type Shape } from '../figure/annotations';
import { FONT_FAMILY } from '../figure/compose';

/** Canvas twin of Shapes.tsx. The context is scaled so that units are millimetres. */
export const drawShape = (ctx: CanvasRenderingContext2D, shape: Shape, image: CanvasImageSource, scale: number) => {
    ctx.save();
    ctx.lineJoin = 'round';

    const stroke = (color: string, width: number) => {
        ctx.strokeStyle = haloFor(color);
        ctx.lineWidth = width * 1.7;
        ctx.stroke();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
    };

    if (shape.kind === 'image') {
        const { source, rect } = shape;
        ctx.drawImage(image, source.x, source.y, source.width, source.height, rect.x, rect.y, rect.width, rect.height);
    } else if (shape.kind === 'text') {
        // Device pixels: browsers round or clamp font sizes of a few units.
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.font = `bold ${shape.size * scale}px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = haloFor(shape.color);
        ctx.lineWidth = shape.size * 0.18 * scale;
        ctx.strokeText(shape.text, shape.at.x * scale, shape.at.y * scale);
        ctx.fillStyle = shape.color;
        ctx.fillText(shape.text, shape.at.x * scale, shape.at.y * scale);
    } else if (shape.kind === 'ellipse') {
        ctx.beginPath();
        ctx.ellipse(shape.center.x, shape.center.y, shape.rx, shape.ry, 0, 0, Math.PI * 2);
        stroke(shape.color, shape.width);
    } else {
        ctx.beginPath();
        shape.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        if (shape.kind === 'line') {
            stroke(shape.color, shape.width);
        } else {
            ctx.closePath();
            if (shape.fill) {
                ctx.globalAlpha = shape.fillOpacity ?? 1;
                ctx.fillStyle = shape.fill;
                ctx.fill();
                ctx.globalAlpha = 1;
            }
            if (shape.stroke) stroke(shape.stroke, shape.width);
        }
    }
    ctx.restore();
};
