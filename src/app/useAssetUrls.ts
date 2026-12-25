import { useEffect, useRef, useState } from 'react';
import type { Assets } from '../figure/types';

/** One object URL per asset, released when the app unmounts. */
const useAssetUrls = (assets: Assets): Record<string, string> => {
    const cache = useRef<Record<string, string>>({});
    const [urls, setUrls] = useState<Record<string, string>>({});

    useEffect(() => {
        for (const asset of Object.values(assets)) cache.current[asset.id] ??= URL.createObjectURL(asset.blob);
        setUrls({ ...cache.current });
    }, [assets]);

    useEffect(() => () => {
        Object.values(cache.current).forEach(url => URL.revokeObjectURL(url));
        cache.current = {};
    }, []);

    return urls;
};

export default useAssetUrls;
