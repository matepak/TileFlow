import type { Halo, Point, Shape } from '../figure/annotations';
import { FONT_FAMILY } from '../figure/compose';
import type { Asset } from '../figure/types';

const path = (points: Point[]) => points.map(p => `${p.x},${p.y}`).join(' ');

/** An invisible wide edge, so thin marks are still easy to grab. */
const hit = { fill: 'none', stroke: 'transparent', strokeWidth: 12, vectorEffect: 'non-scaling-stroke' } as const;

interface Stroked {
    halo?: Halo;
    opacity?: number;
    dash?: number[];
}

const strokes = (Element: 'polyline' | 'polygon' | 'ellipse', geometry: object, color: string, width: number,
    { halo, opacity = 1, dash }: Stroked) => (
    <>
        {halo && (
            <Element {...geometry} fill="none" stroke={halo.color} strokeWidth={width + halo.width * 2}
                strokeOpacity={halo.opacity * opacity} strokeDasharray={dash?.join(' ')} strokeLinejoin="round" />
        )}
        {width > 0 && (
            <Element {...geometry} fill="none" stroke={color} strokeWidth={width} strokeOpacity={opacity}
                strokeDasharray={dash?.join(' ')} strokeLinejoin="round" />
        )}
    </>
);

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
                    textAnchor="middle" dominantBaseline="central" fill={shape.color} opacity={shape.opacity}
                    stroke={shape.halo?.color} strokeWidth={shape.halo && shape.halo.width * 2}
                    strokeOpacity={shape.halo?.opacity} strokeLinejoin="round" paintOrder="stroke">
                    {shape.text}
                </text>
            );
        case 'line': {
            const geometry = { points: path(shape.points) };
            return <>{strokes('polyline', geometry, shape.color, shape.width, shape)}<polyline {...geometry} {...hit} /></>;
        }
        case 'ellipse': {
            const geometry = { cx: shape.center.x, cy: shape.center.y, rx: shape.rx, ry: shape.ry };
            return (
                <>
                    {shape.fill && <ellipse {...geometry} fill={shape.fill} fillOpacity={(shape.fillOpacity ?? 1) * (shape.opacity ?? 1)} />}
                    {strokes('ellipse', geometry, shape.color, shape.width, shape)}
                    <ellipse {...geometry} {...hit} />
                </>
            );
        }
        case 'polygon': {
            const geometry = { points: path(shape.points) };
            const fill = shape.fill
                && <polygon {...geometry} fill={shape.fill} fillOpacity={(shape.fillOpacity ?? 1) * (shape.opacity ?? 1)} />;
            // Without a stroke of its own (arrow head, north pointer) the halo goes under the fill.
            return shape.stroke
                ? <>{fill}{strokes('polygon', geometry, shape.stroke, shape.width, shape)}<polygon {...geometry} {...hit} /></>
                : <>{strokes('polygon', geometry, shape.fill!, 0, shape)}{fill}</>;
        }
    }
};

export default ShapeView;
