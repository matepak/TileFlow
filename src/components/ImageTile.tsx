import { useState } from 'react';
import { LABEL_FONT_FAMILY, LABEL_LINE_HEIGHT } from '../constants/defaultSettings';
import type { GalleryImage, LabelSettings } from '../types';
import { hexToRgba } from '../utils/imageUtils';

export interface TileActions {
    onLabelChange: (id: number, label: string) => void;
    onRemove: (id: number) => void;
}

interface Props extends TileActions {
    image: GalleryImage;
    labels: LabelSettings;
    showControls?: boolean;
}

// Committed on blur/Enter, so sorting by label does not move the tile mid-typing.
const LabelEditor = ({ image, onLabelChange }: Pick<Props, 'image' | 'onLabelChange'>) => {
    const [draft, setDraft] = useState(image.label);
    return (
        <div className="label-editor">
            <span className="editor-label">Label:</span>
            <input
                type="text"
                aria-label={`Label for ${image.fileName}`}
                className="editor-input"
                value={draft}
                onChange={e => setDraft(e.target.value)}
                onBlur={() => onLabelChange(image.id, draft)}
                onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
            />
        </div>
    );
};

/** Label, remove button and hover info shared by both layouts. */
const ImageOverlay = ({ image, labels, showControls = true, onLabelChange, onRemove }: Props) => (
    <>
        {labels.enabled && image.label && (
            <div
                className="image-label"
                style={{
                    backgroundColor: hexToRgba(labels.backgroundColor, labels.backgroundOpacity),
                    color: labels.fontColor,
                    padding: labels.padding,
                    fontSize: labels.fontSize,
                    fontFamily: LABEL_FONT_FAMILY,
                    lineHeight: LABEL_LINE_HEIGHT,
                    whiteSpace: 'nowrap',
                }}
            >
                {image.label}
            </div>
        )}
        {showControls && (
            <>
                <button className="remove-image" aria-label={`Remove ${image.fileName}`} onClick={() => onRemove(image.id)}>
                    <svg className="remove-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
                <div className="image-info">
                    <div className="info-filename">{image.fileName}</div>
                    <div className="info-dimensions">{image.originalWidth}×{image.originalHeight}</div>
                    <LabelEditor image={image} onLabelChange={onLabelChange} />
                </div>
            </>
        )}
    </>
);

export default ImageOverlay;
