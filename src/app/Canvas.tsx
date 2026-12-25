import { isWithin } from './dom';
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';

interface View {
    /** Screen pixels per millimetre. */
    zoom: number;
    x: number;
    y: number;
}

const RULER = 20;
/** A figure drawn at this many pixels per mm counts as 100%, about its size on paper at 96 dpi. */
const ACTUAL = 96 / 25.4;
const clamp = (zoom: number) => Math.min(Math.max(zoom, 0.5), 40);

const Ruler = ({ view, length, vertical }: { view: View; length: number; vertical?: boolean }) => {
    const offset = (vertical ? view.y : view.x) - RULER;
    const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find(s => s * view.zoom >= 48) ?? 1000;
    const first = Math.floor(-offset / view.zoom / step) * step;
    const count = Math.ceil(length / view.zoom / step) + 2;
    return (
        <svg className={vertical ? 'ruler vertical' : 'ruler horizontal'} aria-hidden="true">
            {Array.from({ length: count }, (_, i) => first + i * step).map(mm => {
                const at = offset + mm * view.zoom;
                return (
                    <g key={mm} transform={vertical ? `translate(0 ${at})` : `translate(${at} 0)`}>
                        <line {...(vertical ? { x1: 13, x2: RULER, y1: 0, y2: 0 } : { x1: 0, x2: 0, y1: 13, y2: RULER })} />
                        <text transform={vertical ? 'translate(11 -3) rotate(-90)' : 'translate(3 11)'}>{mm}</text>
                    </g>
                );
            })}
        </svg>
    );
};

interface Props {
    /** Figure size in mm. */
    width: number;
    height: number;
    /** Refits the view when this changes. */
    fitKey: string;
    hand: boolean;
    rulers: boolean;
    active: boolean;
    children: (zoom: number) => ReactNode;
    onBackgroundClick: () => void;
}

const Canvas = ({ width, height, fitKey, hand, rulers, active, children, onBackgroundClick }: Props) => {
    const ref = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState({ width: 0, height: 0 });
    const [view, setView] = useState<View>({ zoom: ACTUAL, x: 60, y: 60 });
    const [space, setSpace] = useState(false);
    const pan = useRef<{ x: number; y: number } | null>(null);
    const fitted = useRef('');

    const fit = useCallback(() => {
        if (!size.width || !width || !height) return;
        // Leave room for the rulers and the floating toolbar.
        const zoom = clamp(Math.min((size.width - 100) / width, (size.height - 160) / height));
        setView({ zoom, x: (size.width - width * zoom) / 2, y: Math.max(RULER + 20, (size.height - 60 - height * zoom) / 2) });
    }, [size, width, height]);

    useEffect(() => {
        const element = ref.current;
        if (!element || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(([entry]) =>
            setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    // Fit when another figure is shown, not on every edit, so the view stays put.
    useEffect(() => {
        if (size.width && height && fitted.current !== fitKey) {
            fitted.current = fitKey;
            fit();
        }
    }, [fit, fitKey, size, height]);

    /** Zooms about a point given relative to the canvas. */
    const zoomAt = useCallback((factor: number, x: number, y: number) => setView(v => {
        const zoom = clamp(v.zoom * factor);
        return { zoom, x: x - ((x - v.x) * zoom) / v.zoom, y: y - ((y - v.y) * zoom) / v.zoom };
    }), []);

    useEffect(() => {
        const element = ref.current!;
        // Not a React handler: the page must not zoom or scroll with the canvas.
        const handleWheel = (event: WheelEvent) => {
            event.preventDefault();
            const bounds = element.getBoundingClientRect();
            if (event.ctrlKey || event.metaKey) {
                zoomAt(Math.exp(-event.deltaY / 300), event.clientX - bounds.left, event.clientY - bounds.top);
            } else {
                setView(v => ({ ...v, x: v.x - event.deltaX, y: v.y - event.deltaY }));
            }
        };
        element.addEventListener('wheel', handleWheel, { passive: false });
        return () => element.removeEventListener('wheel', handleWheel);
    }, [zoomAt]);

    useEffect(() => {
        if (!active) return;
        const typing = (event: KeyboardEvent) => isWithin(event.target, 'input, select, textarea, button');
        const down = (event: KeyboardEvent) => {
            if (typing(event)) return;
            if (event.code === 'Space') {
                event.preventDefault();
                setSpace(true);
            } else if (event.shiftKey && event.code === 'Digit1') fit();
        };
        const up = (event: KeyboardEvent) => event.code === 'Space' && setSpace(false);
        const release = () => setSpace(false);
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', release);
        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', release);
        };
    }, [active, fit]);

    const panning = hand || space;
    const startPan = (event: PointerEvent) => {
        if (!(panning && event.button === 0) && event.button !== 1) return;
        event.preventDefault();
        event.stopPropagation();
        pan.current = { x: event.clientX, y: event.clientY };
        ref.current!.setPointerCapture?.(event.pointerId);
    };
    const movePan = (event: PointerEvent) => {
        const from = pan.current;
        if (!from) return;
        pan.current = { x: event.clientX, y: event.clientY };
        setView(v => ({ ...v, x: v.x + event.clientX - from.x, y: v.y + event.clientY - from.y }));
    };

    const zoomBy = (factor: number) => zoomAt(factor, size.width / 2, size.height / 2);

    return (
        <div
            ref={ref}
            className={`canvas ${panning ? 'panning' : ''}`}
            onPointerDownCapture={startPan}
            onPointerMove={movePan}
            onPointerUp={() => { pan.current = null; }}
            onPointerCancel={() => { pan.current = null; }}
            onClick={event => event.target === event.currentTarget && onBackgroundClick()}
        >
            <div className="stage" style={{ transform: `translate(${view.x}px, ${view.y}px)` }}>
                {children(view.zoom)}
            </div>
            {rulers && (
                <>
                    <Ruler view={view} length={size.width} />
                    <Ruler view={view} length={size.height} vertical />
                    <div className="ruler-corner" />
                </>
            )}
            <div className="zoom">
                <button aria-label="Zoom out" onClick={() => zoomBy(1 / 1.25)}>−</button>
                <button aria-label="Fit figure" title="Fit (Shift+1)" onClick={fit}>{Math.round((view.zoom / ACTUAL) * 100)}%</button>
                <button aria-label="Zoom in" onClick={() => zoomBy(1.25)}>+</button>
            </div>
        </div>
    );
};

export default Canvas;
