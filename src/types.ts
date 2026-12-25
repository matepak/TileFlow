export interface GalleryImage {
    id: number;
    fileName: string;
    label: string;
    src: string;
    originalWidth: number;
    originalHeight: number;
    aspectRatio: number;
}

export type LayoutType = 'row' | 'packery';
export type LastRowBehavior = 'justify' | 'left' | 'fill';
export type SortType = 'label' | 'filename' | 'size' | 'none';
export type SortDirection = 'asc' | 'desc';

export interface SortingSettings {
    type: SortType;
    direction: SortDirection;
}

export interface LabelSettings {
    enabled: boolean;
    fontSize: number;
    fontColor: string;
    backgroundColor: string;
    backgroundOpacity: number;
    padding: number;
}

export interface LayoutSettings {
    rowHeight: number;
    imageSpacing: number;
    containerPadding: number;
    lastRowBehavior: LastRowBehavior;
    preventUpscaling: boolean;
    backgroundColor: string;
    forceImagesPerRow: { enabled: boolean; count: number };
    sorting: SortingSettings;
    labels: LabelSettings;
    export: { dpi: number; widthMm: number };
}

export type UpdateSettings = (patch: Partial<LayoutSettings>) => void;

export interface SceneItem {
    image: GalleryImage;
    x: number;
    y: number;
    width: number;
    height: number;
}

/** A laid-out figure in layout pixels; the screen and the export both use it. */
export interface Scene {
    items: SceneItem[];
    width: number;
    height: number;
}
