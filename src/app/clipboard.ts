/** Also works without a secure context, where the async clipboard API is missing. */
export const copy = async (plain: string, html?: string): Promise<boolean> => {
    const handleCopy = (event: ClipboardEvent) => {
        event.clipboardData?.setData('text/plain', plain);
        if (html) event.clipboardData?.setData('text/html', html);
        event.preventDefault();
    };
    document.addEventListener('copy', handleCopy, { once: true });
    const done = document.execCommand?.('copy') ?? false;
    document.removeEventListener('copy', handleCopy);
    if (done) return true;
    try {
        await navigator.clipboard.writeText(plain);
        return true;
    } catch {
        return false;
    }
};
