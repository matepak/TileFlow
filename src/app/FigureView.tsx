import { useRef, useState, type PointerEvent } from 'react';
import { boundsOf, type Point } from '../figure/annotations';
import { FONT_FAMILY, hitTest, type Scene, type ScenePanel } from '../figure/compose';
import type { Zone } from '../figure/model';
import type { Assets, FigureStyle, Rect } from '../figure/types';
import ShapeView from './Shapes';
import type { Tool } from './tools';

interface Props {
    scene: Scene;
    style: FigureStyle;
    assets: Assets;
    urls: Record<string, string>;
    selected: string | null;
    onSelect: (id: string | null) => void;
    onMove: (id: string, targetId: string, zone: Zone) => void;
    tool: Tool;
    annotation: string | null;
    onAnnotation: (id: string | null) => void;
    /** Points are in the panel's source-image pixels. */
    onDraw: (panelId: string, points: Point[]) => void;
    onShift: (panelId: string, annotationId: string, dx: number, dy: number) => void;
}

interface Gesture {
    kind: 'panel' | 'draw' | 'shift';
    panel: ScenePanel;
    annotation?: string;
    x: number;
    y: number;
    moved: boolean;
    /** Path so far, in figure millimetres. */
    path: Point[];
}

const zoneRect = (rect: Rect, zone: Zone): Rect => ({
    x: zone === 'right' ? rect.x + rect.width / 2 : rect.x,
    y: zone === 'bottom' ? rect.y + rect.height / 2 : rect.y,
    width: zone === 'left' || zone === 'right' ? rect.width / 2 : rect.width,
    height: zone === 'top' || zone === 'bottom' ? rect.height / 2 : rect.height,
});

const freehand: Tool[] = ['outline', 'region'];
const single: Tool[] = ['text', 'north'];

const toSource = ({ rect, source }: ScenePanel, p: Point): Point => ({
    x: source.x + ((p.x - rect.x) * source.width) / rect.width,
    y: source.y + ((p.y - rect.y) * source.height) / rect.height,
});

const FigureView = ({
    scene, style, assets, urls, selected, onSelect, onMove, tool, annotation, onAnnotation, onDraw, onShift,
}: Props) => {
    const svgRef = useRef<SVGSVGElement>(null);
    const gesture = useRef<Gesture | null>(null);
    const [drop, setDrop] = useState<{ id: string; zone: Zone } | null>(null);
    const [preview, setPreview] = useState<Gesture | null>(null);

    const pointAt = (event: PointerEvent): Point => {
        const bounds = svgRef.current!.getBoundingClientRect();
        const scale = scene.width / bounds.width;
        return { x: (event.clientX - bounds.left) * scale, y: (event.clientY - bounds.top) * scale };
    };

    /** Drawing stays inside the panel where it started. */
    const within = ({ rect }: ScenePanel, p: Point): Point => ({
        x: Math.min(Math.max(p.x, rect.x), rect.x + rect.width),
        y: Math.min(Math.max(p.y, rect.y), rect.y + rect.height),
    });

    const start = (event: PointerEvent, panel: ScenePanel) => {
        if (event.button !== 0) return;
        const mark = (event.target as Element).closest('[data-annotation]')?.getAttribute('data-annotation');
        const kind = tool !== 'select' ? 'draw' : mark ? 'shift' : 'panel';
        gesture.current = {
            kind, panel, annotation: mark ?? undefined,
            x: event.clientX, y: event.clientY, moved: false, path: [within(panel, pointAt(event))],
        };
        svgRef.current!.setPointerCapture?.(event.pointerId);
        onSelect(panel.id);
        if (kind !== 'draw') onAnnotation(mark ?? null);
    };

    const handleMove = (event: PointerEvent) => {
        const current = gesture.current;
        if (!current) return;
        current.moved ||= Math.hypot(event.clientX - current.x, event.clientY - current.y) > 6;
        if (!current.moved) return;
        const point = pointAt(event);
        if (current.kind === 'panel') {
            const target = hitTest(scene, point.x, point.y);
            setDrop(target && target.id !== current.panel.id ? target : null);
            return;
        }
        const next = current.kind === 'draw' ? within(current.panel, point) : point;
        current.path = current.kind === 'draw' && freehand.includes(tool)
            ? [...current.path, next]
            : [current.path[0], next];
        setPreview({ ...current });
    };

    const endGesture = () => {
        gesture.current = null;
        setDrop(null);
        setPreview(null);
    };

    const handleUp = (event: PointerEvent) => {
        const current = gesture.current;
        if (!current) return;
        const { kind, panel, path, moved } = current;
        if (kind === 'panel' && moved) {
            const { x, y } = pointAt(event);
            const target = hitTest(scene, x, y);
            if (target) onMove(panel.id, target.id, target.zone);
        } else if (kind === 'shift' && moved) {
            const from = toSource(panel, path[0]);
            const to = toSource(panel, path[path.length - 1]);
            onShift(panel.id, current.annotation!, to.x - from.x, to.y - from.y);
        } else if (kind === 'draw' && (moved || single.includes(tool))) {
            // A shape needs some size; a freehand path also needs more than a straight step.
            if (!freehand.includes(tool) || path.length > 2) onDraw(panel.id, path.map(p => toSource(panel, p)));
        }
        endGesture();
    };

    const dropPanel = drop && scene.panels.find(panel => panel.id === drop.id);

    return (
        <svg
            ref={svgRef}
            className="figure"
            viewBox={`0 0 ${scene.width} ${scene.height}`}
            style={{
                aspectRatio: `${scene.width} / ${scene.height}`,
                // Fits the whole figure in the window, however tall it is.
                width: `min(100%, 1000px, (100vh - 230px) * ${scene.width / scene.height})`,
                background: style.background,
            }}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onPointerCancel={endGesture}
        >
            {scene.panels.map(panel => {
                const { id, assetId, rect, source, letter, shapes } = panel;
                return (
                <g
                    key={id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Panel ${letter?.text ?? ''}: ${assets[assetId].name}`}
                    aria-pressed={selected === id}
                    className={tool === 'select' ? 'panel' : 'panel drawing'}
                    onClick={() => onSelect(id)}
                    onKeyDown={event => (event.key === 'Enter' || event.key === ' ') && onSelect(id)}
                    onPointerDown={event => start(event, panel)}
                >
                    <svg
                        x={rect.x}
                        y={rect.y}
                        width={rect.width}
                        height={rect.height}
                        viewBox={`${source.x} ${source.y} ${source.width} ${source.height}`}
                        preserveAspectRatio="none"
                    >
                        <image href={urls[assetId]} width={assets[assetId].width} height={assets[assetId].height} />
                    </svg>
                    {/* A nested svg clips marks to their panel. */}
                    <svg x={rect.x} y={rect.y} width={rect.width} height={rect.height}
                        viewBox={`${rect.x} ${rect.y} ${rect.width} ${rect.height}`}>
                        {shapes.map((shape, index) => {
                            const isMark = shape.kind !== 'image' && !['mask', 'inset-source', 'inset-frame', 'scale-bar'].includes(shape.id);
                            const shifting = preview?.kind === 'shift' && preview.annotation === shape.id;
                            const [from, to] = shifting ? [preview.path[0], preview.path[preview.path.length - 1]] : [];
                            return (
                                <g
                                    key={index}
                                    data-annotation={isMark ? shape.id : undefined}
                                    className={isMark && annotation === shape.id ? 'mark active' : 'mark'}
                                    transform={shifting ? `translate(${to!.x - from!.x} ${to!.y - from!.y})` : undefined}
                                >
                                    <ShapeView shape={shape} asset={assets[assetId]} url={urls[assetId]} />
                                </g>
                            );
                        })}
                    </svg>
                    {letter && (
                        <>
                            <rect {...letter.box} fill={style.letterBackground} />
                            <text
                                x={letter.box.x + letter.box.width / 2}
                                y={letter.box.y + letter.box.height / 2}
                                fontSize={letter.fontSize}
                                fontFamily={FONT_FAMILY}
                                fontWeight="bold"
                                textAnchor="middle"
                                dominantBaseline="central"
                                fill={style.letterColor}
                            >
                                {letter.text}
                            </text>
                        </>
                    )}
                    {selected === id && <rect {...rect} className="selection" />}
                </g>
                );
            })}
            {preview?.kind === 'draw' && (
                ['box', 'ellipse', 'mask', 'inset'].includes(tool)
                    ? <rect {...boundsOf(preview.path)} className="preview" />
                    : <polyline points={preview.path.map(p => `${p.x},${p.y}`).join(' ')} className="preview" />
            )}
            {drop && dropPanel && <rect {...zoneRect(dropPanel.rect, drop.zone)} className="drop-zone" />}
        </svg>
    );
};

export default FigureView;
