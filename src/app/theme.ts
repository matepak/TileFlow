import { useEffect, useState } from 'react';
import { savePreferences, usePreferences } from './preferences';

export type Theme = 'light' | 'dark';

const query = () => window.matchMedia?.('(prefers-color-scheme: light)');

/** Follows the system unless a theme is chosen. */
export const useTheme = () => {
    const { theme: chosen } = usePreferences();
    const [system, setSystem] = useState<Theme>(() => (query()?.matches ? 'light' : 'dark'));
    const theme = chosen === 'system' ? system : chosen;

    useEffect(() => {
        const media = query();
        const change = () => setSystem(media.matches ? 'light' : 'dark');
        media?.addEventListener?.('change', change);
        return () => media?.removeEventListener?.('change', change);
    }, []);

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
    }, [theme]);

    return [theme, () => savePreferences({ theme: theme === 'dark' ? 'light' : 'dark' })] as const;
};
