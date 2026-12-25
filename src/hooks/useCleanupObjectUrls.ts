import { useEffect, useRef } from 'react';

/** Revokes the blob URLs of whatever images exist when the component unmounts. */
const useCleanupObjectUrls = (images: { src: string }[]) => {
    const latest = useRef(images);
    useEffect(() => {
        latest.current = images;
    }, [images]);
    useEffect(() => () => latest.current.forEach(image => URL.revokeObjectURL(image.src)), []);
};

export default useCleanupObjectUrls;
