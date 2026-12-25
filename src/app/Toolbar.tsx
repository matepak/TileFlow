import {
    ArrowUpRight, Circle, EyeOff, Hand, MousePointer2, Navigation2, PenTool, Pentagon, Ruler, Square, Type, ZoomIn,
    type LucideIcon,
} from 'lucide-react';
import { toolNames, tools, type Tool } from './tools';

const icons: Record<Tool, LucideIcon> = {
    select: MousePointer2, arrow: ArrowUpRight, box: Square, ellipse: Circle, outline: PenTool, region: Pentagon,
    text: Type, north: Navigation2, calibrate: Ruler, mask: EyeOff, inset: ZoomIn,
};

/** Tools that begin a new group, shown with a divider. */
const groupStarts: Tool[] = ['arrow', 'calibrate'];

interface Props {
    tool: Tool;
    hand: boolean;
    onTool: (tool: Tool) => void;
    onHand: () => void;
    children?: React.ReactNode;
}

const Toolbar = ({ tool, hand, onTool, onHand, children }: Props) => (
    <div className="toolbar" role="toolbar" aria-label="Tools">
        {tools.map(t => {
            const Icon = icons[t];
            const button = (
                <button key={t} className="tool" aria-label={toolNames[t]} title={toolNames[t]}
                    aria-pressed={!hand && tool === t} onClick={() => onTool(t)}>
                    <Icon size={18} />
                </button>
            );
            if (t === 'select') {
                return [button, (
                    <button key="hand" className="tool" aria-label="Hand" title="Hand (H, or hold Space)"
                        aria-pressed={hand} onClick={onHand}>
                        <Hand size={18} />
                    </button>
                )];
            }
            return groupStarts.includes(t) ? [<span key={`${t}-line`} className="divider" />, button] : button;
        })}
        {children && <span className="divider" />}
        {children}
    </div>
);

export default Toolbar;
