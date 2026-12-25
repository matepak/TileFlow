import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Pipette } from 'lucide-react';
import { colors } from '../figure/annotations';
import { hexColor, splitAlpha, withAlpha } from '../figure/color';
import { fromRgb, hexToHsv, hsvToHex, popoverPosition, toRgb, type Hsv } from './color';

/** Greys for letters and backgrounds, then the colour-blind safe set of the annotations. */
const swatches = [...new Set(['#000000', '#404040', '#808080', '#bfbfbf', '#f2f2f2', '#ffffff', ...Object.values(colors)])];

type EyeDropperWindow = Window & { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } };

const clamp = (value: number) => Math.max(0, Math.min(1, value));

/** A full picker drawn by the app: the browser's own popup can open off screen. */
const ColorField = ({ label, value, opaque, onChange }: {
    label: string;
    /** `#rrggbb` or `#rrggbbaa`. */
    value: string;
    /** No transparency to choose. */
    opaque?: boolean;
    onChange: (value: string) => void;
}) => {
    const [solid, alpha] = splitAlpha(value.toLowerCase());
    const setColor = (color: string) => onChange(withAlpha(color, alpha));
    /** Shows a see-through colour over a chequered ground. */
    const shown = (color: string) => ({ background: `linear-gradient(${color}, ${color}), var(--checker)` });
    const id = useId();
    const [open, setOpen] = useState(false);
    const [place, setPlace] = useState({ left: 0, top: 0 });
    // Kept beside the value, so black and greys do not lose the chosen hue.
    const [picked, setPicked] = useState<Hsv>(() => hexToHsv(solid));
    const hsv = hsvToHex(picked) === solid ? picked : hexToHsv(solid);
    const anchor = useRef<HTMLButtonElement>(null);
    const popover = useRef<HTMLDivElement>(null);
    const EyeDropper = (window as EyeDropperWindow).EyeDropper;

    const pick = (change: Partial<Hsv>) => {
        const next = { ...hsv, ...change };
        setPicked(next);
        setColor(hsvToHex(next));
    };

    useLayoutEffect(() => {
        if (!open) return;
        const move = () => {
            const box = popover.current!;
            setPlace(popoverPosition(anchor.current!.getBoundingClientRect(),
                { width: box.offsetWidth, height: box.offsetHeight },
                { width: document.documentElement.clientWidth, height: window.innerHeight }));
        };
        move();
        window.addEventListener('resize', move);
        document.addEventListener('scroll', move, true);
        return () => {
            window.removeEventListener('resize', move);
            document.removeEventListener('scroll', move, true);
        };
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const outside = (event: Event) => {
            const target = event.target as Node;
            if (!popover.current?.contains(target) && !anchor.current?.contains(target)) setOpen(false);
        };
        const escape = (event: globalThis.KeyboardEvent) => event.key === 'Escape' && setOpen(false);
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape);
        return () => {
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('keydown', escape);
        };
    }, [open]);

    const point = (event: PointerEvent<HTMLDivElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        if (!box.width) return;
        pick({ s: clamp((event.clientX - box.left) / box.width), v: 1 - clamp((event.clientY - box.top) / box.height) });
    };
    const nudge = (event: KeyboardEvent) => {
        const step = event.shiftKey ? 0.1 : 0.02;
        const moves: Record<string, Partial<Hsv>> = {
            ArrowLeft: { s: clamp(hsv.s - step) }, ArrowRight: { s: clamp(hsv.s + step) },
            ArrowUp: { v: clamp(hsv.v + step) }, ArrowDown: { v: clamp(hsv.v - step) },
        };
        if (!moves[event.key]) return;
        event.preventDefault();
        pick(moves[event.key]);
    };
    const sample = () => new EyeDropper!().open().then(
        result => setColor(result.sRGBHex.toLowerCase()),
        // Escape cancels the eyedropper; there is nothing to report.
        () => {});

    const rgb = toRgb(solid);

    return (
        <>
            <div className="field">
                <span className="field-label">{label}</span>
                <button ref={anchor} className="swatch" aria-label={`${label} ${value}`} aria-haspopup="dialog"
                    aria-expanded={open} aria-controls={id} style={shown(value)} onClick={() => setOpen(!open)} />
            </div>
            {open && (
                <div ref={popover} id={id} className="color-panel" role="dialog" aria-label={label} style={place}>
                    <div className="shade" role="group" tabIndex={0}
                        aria-label={`${label} saturation and brightness, use arrow keys`}
                        style={{ backgroundColor: `hsl(${hsv.h} 100% 50%)` }}
                        onPointerDown={event => {
                            event.preventDefault();
                            event.currentTarget.focus();
                            event.currentTarget.setPointerCapture?.(event.pointerId);
                            point(event);
                        }}
                        onPointerMove={event => event.buttons === 1 && point(event)}
                        onKeyDown={nudge}>
                        <span className="shade-mark" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: solid }} />
                    </div>
                    <div className="color-row">
                        {EyeDropper && (
                            <button className="icon" aria-label="Pick a colour from the screen" title="Pick from the screen" onClick={sample}>
                                <Pipette size={15} />
                            </button>
                        )}
                        <span className="color-preview" style={shown(value)} />
                        <input type="range" className="hue" aria-label={`${label} hue`} min={0} max={360}
                            value={Math.round(hsv.h)} onChange={event => pick({ h: Number(event.target.value) })} />
                    </div>
                    {!opaque && (
                        <div className="color-row">
                            <input type="range" className="alpha" aria-label={`${label} opacity`} min={0} max={100}
                                value={Math.round(alpha * 100)} style={{ background: `linear-gradient(to right, transparent, ${solid}), var(--checker)` }}
                                onChange={event => onChange(withAlpha(solid, Number(event.target.value) / 100))} />
                            <span className="hint">{Math.round(alpha * 100)}%</span>
                        </div>
                    )}
                    {/* Uncontrolled while typing; only complete values are applied. */}
                    <div className="color-values">
                        <label className="hex">
                            <input type="text" aria-label={`${label} hex code`} key={value} defaultValue={value} spellCheck={false}
                                onChange={event => {
                                    const code = event.target.value.trim().replace(/^#?/, '#').toLowerCase();
                                    // Six digits keep the transparency, eight set it.
                                    if (hexColor.test(code) && !(opaque && code.length > 7)) {
                                        if (code.length > 7) onChange(withAlpha(code, splitAlpha(code)[1]));
                                        else setColor(code);
                                    }
                                }} />
                            HEX
                        </label>
                        {['red', 'green', 'blue'].map((channel, index) => (
                            <label key={channel}>
                                <input type="number" min={0} max={255} aria-label={`${label} ${channel}`}
                                    key={rgb[index]} defaultValue={rgb[index]}
                                    onChange={event => {
                                        const next = Number(event.target.value);
                                        if (event.target.value !== '' && next >= 0 && next <= 255) {
                                            setColor(fromRgb(rgb.map((old, i) => (i === index ? next : old))));
                                        }
                                    }} />
                                {channel[0].toUpperCase()}
                            </label>
                        ))}
                    </div>
                    <div className="swatches">
                        {swatches.map(color => (
                            <button key={color} className="swatch" aria-label={`Use ${color}`} title={color}
                                aria-current={color === solid} style={{ background: color }}
                                onClick={() => setColor(color)} />
                        ))}
                    </div>
                </div>
            )}
        </>
    );
};

export default ColorField;
