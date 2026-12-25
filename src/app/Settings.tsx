import { effectiveDpi, type ScenePanel } from '../figure/compose';
import { templates, type Template } from '../figure/model';
import { barLabels, corners, letterOrders, letterStyles, type Asset, type Crop, type FigureStyle } from '../figure/types';
import { NumberField, RangeField, SelectField } from './controls';

const templateNames: Record<Template, string> = {
    row: 'One row', grid: 'Grid', 'large-left': 'Large left', 'large-top': 'Large top',
};

const aspects = { original: null, '1:1': 1, '4:3': 4 / 3, '3:4': 3 / 4, '3:2': 3 / 2, '2:3': 2 / 3, '16:9': 16 / 9 } as const;
type AspectName = keyof typeof aspects;

export const TemplateSettings = ({ onApply }: { onApply: (template: Template) => void }) => (
    <section>
        <h2>Layout</h2>
        <div className="buttons">
            {templates.map(template => (
                <button key={template} onClick={() => onApply(template)}>{templateNames[template]}</button>
            ))}
        </div>
        <p className="hint">Drag a panel to the edge of another to place it there, or to its middle to swap.</p>
    </section>
);

export const StyleSettings = ({ style, onChange }: {
    style: FigureStyle;
    onChange: (patch: Partial<FigureStyle>, key: string) => void;
}) => (
    <section>
        <h2>Figure</h2>
        <NumberField label="Width (mm)" value={style.widthMm} min={20} max={500}
            onChange={widthMm => onChange({ widthMm }, 'width')} />
        <NumberField label="Gap (mm)" value={style.gapMm} min={0} max={30} step={0.5}
            onChange={gapMm => onChange({ gapMm }, 'gap')} />
        <NumberField label="Resolution (DPI)" value={style.dpi} min={72} max={1200}
            onChange={dpi => onChange({ dpi }, 'dpi')} />
        <SelectField label="Letters" value={style.letterStyle} options={letterStyles}
            onChange={letterStyle => onChange({ letterStyle }, 'letters')} />
        <NumberField label="Line width (pt)" value={style.lineWidthPt} min={0.25} max={8} step={0.25}
            onChange={lineWidthPt => onChange({ lineWidthPt }, 'line')} />
        <SelectField label="Scale bar text" value={style.scaleBarLabel} options={barLabels}
            onChange={scaleBarLabel => onChange({ scaleBarLabel }, 'barLabel')} />
        <SelectField label="Letter order" value={style.letterOrder} options={letterOrders}
            onChange={letterOrder => onChange({ letterOrder }, 'order')} />
        <SelectField label="Letter corner" value={style.letterPosition} options={corners}
            onChange={letterPosition => onChange({ letterPosition }, 'corner')} />
        <NumberField label="Letter size (pt)" value={style.letterSizePt} min={5} max={36}
            onChange={letterSizePt => onChange({ letterSizePt }, 'letterSize')} />
        {([['letterColor', 'Letter colour'], ['letterBackground', 'Letter box'], ['background', 'Background']] as const)
            .map(([key, label]) => (
                <div className="field" key={key}>
                    <label htmlFor={key}>{label}</label>
                    <input id={key} type="color" value={style[key]}
                        onChange={event => onChange({ [key]: event.target.value }, key)} />
                </div>
            ))}
    </section>
);

export const PanelSettings = ({ panel, crop, asset, onCrop, onRemove }: {
    panel: ScenePanel;
    crop: Crop;
    asset: Asset;
    onCrop: (patch: Partial<Crop>, key: string) => void;
    onRemove: () => void;
}) => {
    const aspect = (Object.keys(aspects) as AspectName[]).find(name => aspects[name] === crop.aspect) ?? 'original';
    return (
        <section>
            <h2>Panel {panel.letter?.text}</h2>
            <p className="hint">{asset.name}, {asset.width}×{asset.height} px</p>
            <SelectField label="Crop shape" value={aspect} options={Object.keys(aspects) as AspectName[]}
                onChange={name => onCrop({ aspect: aspects[name] }, 'aspect')} />
            <RangeField label="Zoom" value={crop.zoom} min={1} max={5} step={0.05}
                onChange={zoom => onCrop({ zoom }, `zoom-${panel.id}`)} />
            <RangeField label="Horizontal position" value={crop.x} min={0} max={1} step={0.01}
                onChange={x => onCrop({ x }, `x-${panel.id}`)} />
            <RangeField label="Vertical position" value={crop.y} min={0} max={1} step={0.01}
                onChange={y => onCrop({ y }, `y-${panel.id}`)} />
            <p className="hint">{effectiveDpi(panel.source, panel.rect.width)} DPI from the original at print size</p>
            <button onClick={onRemove}>Remove panel</button>
        </section>
    );
};
