import { haloFor, type Point, type Shape } from '../figure/annotations';
import { FONT_FAMILY } from '../figure/compose';
import type { Asset } from '../figure/types';

const path = (points: Point[]) => points.map(p => `${p.x},${p.y}`).join(' ');

const ShapeView = ({ shape, asset, url }: { shape: Shape; asset: Asset; url: string }) => {
    switch (shape.kind) {
        case 'image':
            return (
                <svg {...shape.rect} preserveAspectRatio="none"
                    viewBox={`${shape.source.x} ${shape.source.y} ${shape.source.width} ${shape.source.height}`}>
                    <image href={url} width={asset.width} height={asset.height} />
                </svg>
            );
        case 'text':
            return (
                <text x={shape.at.x} y={shape.at.y} fontSize={shape.size} fontFamily={FONT_FAMILY} fontWeight="bold"
                    textAnchor="middle" dominantBaseline="central" fill={shape.color}
                    stroke={haloFor(shape.color)} strokeWidth={shape.size * 0.18} paintOrder="stroke">
                    {shape.text}
                </text>
            );
        case 'line':
            return (
                <>
                    <polyline points={path(shape.points)} fill="none" stroke={haloFor(shape.color)} strokeWidth={shape.width * 1.7} />
                    <polyline points={path(shape.points)} fill="none" stroke={shape.color} strokeWidth={shape.width} />
                </>
            );
        case 'ellipse': {
            const geometry = { cx: shape.center.x, cy: shape.center.y, rx: shape.rx, ry: shape.ry, fill: 'none' };
            return (
                <>
                    <ellipse {...geometry} stroke={haloFor(shape.color)} strokeWidth={shape.width * 1.7} />
                    <ellipse {...geometry} stroke={shape.color} strokeWidth={shape.width} />
                </>
            );
        }
        case 'polygon':
            return (
                <>
                    {shape.fill && <polygon points={path(shape.points)} fill={shape.fill} fillOpacity={shape.fillOpacity} />}
                    {shape.stroke && (
                        <>
                            <polygon points={path(shape.points)} fill="none" stroke={haloFor(shape.stroke)}
                                strokeWidth={shape.width * 1.7} strokeLinejoin="round" />
                            <polygon points={path(shape.points)} fill="none" stroke={shape.stroke}
                                strokeWidth={shape.width} strokeLinejoin="round" />
                        </>
                    )}
                </>
            );
    }
};

export default ShapeView;
