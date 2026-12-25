import { useEffect, useState, type RefObject } from 'react';

/** Content-box width of the element (padding already excluded). */
const useContainerWidth = (ref: RefObject<HTMLElement | null>): number => {
    const [width, setWidth] = useState(0);

    useEffect(() => {
        if (!ref.current) return;
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(ref.current);
        return () => observer.disconnect();
    }, [ref]);

    return width;
};

export default useContainerWidth;
