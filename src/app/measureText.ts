import { FONT_FAMILY, type Measure } from '../figure/compose';

let context: CanvasRenderingContext2D | null | undefined;

export const measureText: Measure = (text, fontSize) => {
    context ??= document.createElement('canvas').getContext('2d');
    if (!context) return text.length * fontSize * 0.6;
    context.font = `bold 100px ${FONT_FAMILY}`;
    return (context.measureText(text).width * fontSize) / 100;
};
