import type { LayoutSettings, UpdateSettings } from '../types';

export interface PanelProps {
    settings: LayoutSettings;
    onChange: UpdateSettings;
}
