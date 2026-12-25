import { useEffect, useMemo, useRef, type RefObject } from 'react';
import useContainerWidth from '../hooks/useContainerWidth';
import type { GalleryImage, LayoutSettings, Scene } from '../types';
import { computeRowLayout } from '../utils/layoutCalculator';
import EmptyGallery from './EmptyGallery';
import ImageOverlay, { type TileActions } from './ImageTile';

export interface DisplayProps extends TileActions {
    images: GalleryImage[];
    settings: LayoutSettings;
    /** Filled by the active layout so that export can read the current figure. */
    sceneRef: RefObject<(() => Scene) | null>;
    onSelectImages: () => void;
}

const RowDisplay = ({ images, settings, sceneRef, onSelectImages, ...actions }: DisplayProps) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const width = useContainerWidth(containerRef);
    const scene = useMemo(() => computeRowLayout(images, width, settings), [images, width, settings]);

    useEffect(() => {
        sceneRef.current = () => scene;
    }, [scene, sceneRef]);

    return (
        <div
            ref={containerRef}
            className="image-gallery"
            style={{ padding: settings.containerPadding, backgroundColor: settings.backgroundColor }}
        >
            {images.length === 0 ? (
                <EmptyGallery onSelect={onSelectImages} />
            ) : (
                <div style={{ position: 'relative', height: scene.height }}>
                    {scene.items.map(({ image, x, y, width, height }) => (
                        <div
                            key={image.id}
                            className="image-container"
                            style={{ position: 'absolute', left: x, top: y, width, height }}
                        >
                            <img src={image.src} alt={image.fileName} className="gallery-image" />
                            <ImageOverlay image={image} labels={settings.labels} {...actions} />
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default RowDisplay;
