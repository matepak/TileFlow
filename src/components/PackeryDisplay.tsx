import { useEffect, useRef, useState } from 'react';
import usePackery from '../hooks/usePackery';
import type { Scene, SceneItem } from '../types';
import EmptyGallery from './EmptyGallery';
import ImageOverlay from './ImageTile';
import type { DisplayProps } from './RowDisplay';

interface Props extends DisplayProps {
    onReorder: (ids: number[]) => void;
}

const PackeryDisplay = ({ images, settings, sceneRef, onSelectImages, onReorder, ...actions }: Props) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [dragging, setDragging] = useState(false);
    const gap = settings.imageSpacing;
    const columns = settings.forceImagesPerRow.enabled ? settings.forceImagesPerRow.count : 4;

    usePackery({
        containerRef,
        layoutKey: `${columns}:${images.map(image => image.id).join(',')}`,
        gutter: gap,
        draggable: dragging,
        onReorder,
    });

    // Packery owns the positions, so the export scene is measured from the DOM.
    useEffect(() => {
        sceneRef.current = (): Scene => {
            const items: SceneItem[] = [];
            containerRef.current?.querySelectorAll<HTMLElement>('.gallery-item').forEach(element => {
                const image = images.find(candidate => candidate.id === Number(element.dataset.id));
                if (!image) return;
                items.push({
                    image,
                    x: element.offsetLeft,
                    y: element.offsetTop,
                    width: element.offsetWidth,
                    height: element.offsetHeight,
                });
            });
            const left = Math.min(...items.map(item => item.x));
            const top = Math.min(...items.map(item => item.y));
            items.forEach(item => {
                item.x -= left;
                item.y -= top;
            });
            return {
                items,
                width: Math.max(0, ...items.map(item => item.x + item.width)),
                height: Math.max(0, ...items.map(item => item.y + item.height)),
            };
        };
    }, [images, sceneRef]);

    return (
        <div className="packery-gallery-wrapper">
            {images.length > 0 && (
                <div className="drag-mode-toggle">
                    <button
                        onClick={() => setDragging(value => !value)}
                        className={`drag-toggle-button ${dragging ? 'active' : ''}`}
                    >
                        {dragging ? 'Exit Drag Mode' : 'Enable Drag Mode'}
                    </button>
                    {dragging && <p className="drag-instructions">Click and drag images to reposition them</p>}
                </div>
            )}
            <div
                className="image-gallery packery-gallery"
                style={{ padding: settings.containerPadding, backgroundColor: settings.backgroundColor }}
            >
                {images.length === 0 ? (
                    <EmptyGallery onSelect={onSelectImages} />
                ) : (
                    <div ref={containerRef} style={{ position: 'relative' }}>
                        {images.map(image => (
                            <div
                                key={image.id}
                                data-id={image.id}
                                className={`gallery-item ${dragging ? 'draggable' : ''}`}
                                style={{ width: `calc((100% - ${(columns - 1) * gap}px) / ${columns})`, margin: 0 }}
                            >
                                <img
                                    src={image.src}
                                    alt={image.fileName}
                                    className="gallery-image"
                                    draggable={false}
                                    style={{ height: 'auto', aspectRatio: image.aspectRatio }}
                                />
                                <ImageOverlay image={image} labels={settings.labels} showControls={!dragging} {...actions} />
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default PackeryDisplay;
