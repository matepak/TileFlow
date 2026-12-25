import { useRef, useState, type PointerEvent } from 'react';
import { FONT_FAMILY, hitTest, type Scene } from '../figure/compose';
import type { Zone } from '../figure/model';
import type { Assets, FigureStyle, Rect } from '../figure/types';

interface Props {
    scene: Scene;
    style: FigureStyle;
    assets: Assets;
    urls: Record<string, string>;
    selected: string | null;
    onSelect: (id: string | null) => void;
    onMove: (id: string, targetId: string, zone: Zone) => void;
}

const zoneRect = (rect: Rect, zone: Zone): Rect => ({
    x: zone === 'right' ? rect.x + rect.width / 2 : rect.x,
    y: zone === 'bottom' ? rect.y + rect.height / 2 : rect.y,
    width: zone === 'left' || zone === 'right' ? rect.width / 2 : rect.width,
    height: zone === 'top' || zone === 'bottom' ? rect.height / 2 : rect.height,
});

const FigureView = ({ scene, style, assets, urls, selected, onSelect, onMove }: Props) => {
    const svgRef = useRef<SVGSVGElement>(null);
    const drag = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);
    const [drop, setDrop] = useState<{ id: string; zone: Zone } | null>(null);

    const targetAt = (event: PointerEvent) => {
        const bounds = svgRef.current!.getBoundingClientRect();
        const scale = scene.width / bounds.width;
        return hitTest(scene, (event.clientX - bounds.left) * scale, (event.clientY - bounds.top) * scale);
    };

    const handleMove = (event: PointerEvent) => {
        const current = drag.current;
        if (!current) return;
        current.moved ||= Math.hypot(event.clientX - current.x, event.clientY - current.y) > 6;
        if (!current.moved) return;
        const target = targetAt(event);
        setDrop(target && target.id !== current.id ? target : null);
    };

    const endDrag = () => {
        drag.current = null;
        setDrop(null);
    };

    const handleUp = (event: PointerEvent) => {
        const current = drag.current;
        const target = current?.moved ? targetAt(event) : null;
        if (current && target) onMove(current.id, target.id, target.zone);
        endDrag();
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
                width: `min(100%, 1000px, (100vh - 190px) * ${scene.width / scene.height})`,
                background: style.background,
            }}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onPointerCancel={endDrag}
        >
            {scene.panels.map(({ id, assetId, rect, source, letter }) => (
                <g
                    key={id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Panel ${letter?.text ?? ''}: ${assets[assetId].name}`}
                    aria-pressed={selected === id}
                    className="panel"
                    onClick={() => onSelect(id)}
                    onKeyDown={event => (event.key === 'Enter' || event.key === ' ') && onSelect(id)}
                    onPointerDown={event => {
                        if (event.button !== 0) return;
                        drag.current = { id, x: event.clientX, y: event.clientY, moved: false };
                        svgRef.current!.setPointerCapture?.(event.pointerId);
                        onSelect(id);
                    }}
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
            ))}
            {drop && dropPanel && <rect {...zoneRect(dropPanel.rect, drop.zone)} className="drop-zone" />}
        </svg>
    );
};

export default FigureView;
