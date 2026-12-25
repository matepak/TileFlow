/** Key events may target the document or window, which have no `matches`. */
export const isWithin = (target: EventTarget | null, selector: string): boolean =>
    target instanceof Element && target.matches(selector);
