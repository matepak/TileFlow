import { colorHex, colorName, annotationTypes, boundsOf, convert, type Annotation } from './annotations';
import { cropRect, letterFor, type Extras } from './compose';
import { panelOrder } from './model';
import type { Profile } from './profile';
import type { Asset, Figure, Metadata, Rect } from './types';

export interface Run {
    text: string;
    italic: boolean;
}

/** `{field}` is replaced, `[...]` disappears if a field in it is empty, `*` toggles italics. */
export const renderTemplate = (template: string, values: Record<string, string>): Run[] => {
    let italic = false;
    let current = { runs: [] as Run[], empty: false, italic };
    const stack: (typeof current)[] = [];
    const push = (text: string) => {
        if (!text) return;
        const last = current.runs[current.runs.length - 1];
        if (last && last.italic === italic) last.text += text;
        else current.runs.push({ text, italic });
    };
    const close = () => {
        const group = current;
        current = stack.pop()!;
        if (group.empty) italic = group.italic;
        else for (const run of group.runs) {
            const last = current.runs[current.runs.length - 1];
            if (last && last.italic === run.italic) last.text += run.text;
            else current.runs.push(run);
        }
    };

    for (const token of template.split(/(\{[^{}]*\}|[[\]*])/)) {
        if (token === '[') {
            stack.push(current);
            current = { runs: [], empty: false, italic };
        } else if (token === ']' && stack.length > 0) close();
        else if (token === '*') italic = !italic;
        else if (/^\{.*\}$/.test(token)) {
            const key = token.slice(1, -1);
            const value = Object.hasOwn(values, key) ? values[key].trim() : '';
            if (value) push(value);
            else current.empty = true;
        } else push(token);
    }
    while (stack.length > 0) close();
    return current.runs;
};

/** Removes the separators left over when the fields around them are empty. */
const trimRuns = (runs: Run[]): Run[] => {
    const out = runs.map(run => ({ ...run }));
    while (out.length && !(out[0].text = out[0].text.replace(/^[\s,;:]+/, ''))) out.shift();
    while (out.length && !(out[out.length - 1].text = out[out.length - 1].text.replace(/[\s,;:.]+$/, ''))) out.pop();
    return out;
};

const plain = (text: string): Run => ({ text, italic: false });
const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

const letteredPanels = (figure: Figure, order: string[]) =>
    order.map((id, index) => ({
        assetId: figure.panels[id].assetId,
        letter: letterFor(index, figure.style.letterStyle),
        index,
    }));

const plural: Record<Annotation['type'], string> = {
    arrow: 'arrows', box: 'boxes', ellipse: 'ellipses', outline: 'outlines', region: 'shaded areas', text: '', north: '',
};

/** True when any part of a mark is inside the crop. Without image sizes everything counts. */
const visible = (annotation: Annotation, crop: Rect | null) => {
    if (!crop) return true;
    const box = boundsOf(annotation.points);
    return box.x <= crop.x + crop.width && box.x + box.width >= crop.x
        && box.y <= crop.y + crop.height && box.y + box.height >= crop.y;
};

const cropOf = (figure: Figure, id: string, assets?: Record<string, Asset>) => {
    const panel = figure.panels[id];
    const asset = assets?.[panel.assetId];
    return asset ? cropRect(asset, panel.crop) : null;
};

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Groups equal entries and lists the panels they occur in. */
const grouped = (entries: [string, string][]): string[] => {
    const groups = new Map<string, Set<string>>();
    for (const [what, letter] of entries) {
        const letters = groups.get(what) ?? new Set<string>();
        if (letter) letters.add(letter);
        groups.set(what, letters);
    }
    return [...groups].map(([what, letters]) => (letters.size ? `${what} (${[...letters].join(', ')})` : what));
};

export interface CaptionExtras extends Partial<Extras> {
    assets?: Record<string, Asset>;
}

/** `order` is the lettering order of the composed scene. */
export const buildCaption = (
    figure: Figure,
    profile: Profile,
    metadata: Metadata,
    order = panelOrder(figure.layout),
    extras: CaptionExtras = {}
): Run[] => {
    const panels = letteredPanels(figure, order);
    const described = panels.flatMap(({ assetId, letter }) => {
        const body = trimRuns(renderTemplate(profile.caption.panel, metadata[assetId] ?? {}));
        return body.length ? [[...(letter ? [plain(`${letter} `)] : []), ...body]] : [];
    });

    const runs: Run[] = [];
    const name = figure.name.trim();
    if (name) runs.push(plain(sentence(name)));
    const title = figure.title.trim();
    if (title) runs.push(plain(` ${described.length ? `${title.replace(/[.:]$/, '')}:` : sentence(title)}`));
    described.forEach((panel, i) => runs.push(plain(i ? '; ' : ' '), ...panel));
    if (described.length) runs.push(plain('.'));
    if (figure.note.trim()) runs.push(plain(` ${sentence(figure.note.trim())}`));

    const marks: [string, string][] = [];
    const bars: [string, string][] = [];
    const masked: string[] = [];
    for (const { assetId, letter, index } of panels) {
        const id = order[index];
        const panel = figure.panels[id];
        const crop = cropOf(figure, id, extras.assets);
        for (const mark of panel.annotations ?? []) {
            const meaning = mark.meaning.trim();
            if (!meaning || mark.type === 'north' || !visible(mark, crop)) continue;
            const symbol = mark.type === 'text' ? mark.text?.trim() : `${colorName(mark.color)} ${plural[mark.type]}`;
            if (symbol) marks.push([`${symbol}, ${meaning}`, letter]);
        }
        if (panel.scaleBar && (!extras.calibrations || extras.calibrations[assetId])) {
            bars.push([`${panel.scaleBar.length} ${panel.scaleBar.unit}`, letter]);
        }
        if (extras.redactions?.[assetId]?.length) masked.push(letter);
    }
    if (marks.length) {
        const list = grouped(marks).join('; ');
        // Text marks keep their own spelling; colour names start the sentence.
        const colourFirst = annotationTypes.some(type => plural[type] && list.split(',')[0].endsWith(plural[type]));
        runs.push(plain(` ${sentence(colourFirst ? capital(list) : list)}`));
    }
    if (bars.length) runs.push(plain(` ${sentence(`Scale bars: ${grouped(bars).join('; ')}`)}`));
    if (masked.length) {
        const where = masked.filter(Boolean).join(', ');
        runs.push(plain(` Parts of ${where || 'the figure'} are masked for privacy.`));
    }

    const credits = new Map<string, string[]>();
    for (const { assetId, letter } of panels) {
        const who = metadata[assetId]?.[profile.caption.creditField]?.trim();
        if (!who) continue;
        const letters = credits.get(who) ?? [];
        if (letter && !letters.includes(letter)) letters.push(letter);
        credits.set(who, letters);
    }
    if (credits.size) {
        const list = [...credits].map(([who, letters]) => (letters.length ? `${who} (${letters.join(', ')})` : who));
        runs.push(plain(` ${sentence(`${profile.caption.creditLabel}: ${list.join(', ')}`)}`));
    }

    if (runs.length) runs[0] = { ...runs[0], text: runs[0].text.trimStart() };
    return runs;
};

export const toPlain = (runs: Run[]): string => runs.map(run => run.text).join('');

const format = (runs: Run[], escape: (text: string) => string, italic: (text: string) => string) =>
    runs.map(run => (run.italic ? italic(escape(run.text)) : escape(run.text))).join('');

export const toHtml = (runs: Run[]): string =>
    format(runs, t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), t => `<i>${t}</i>`);

const latexSpecial: Record<string, string> = { '\\': '\\textbackslash{}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}' };

export const toLatex = (runs: Run[]): string =>
    format(runs, t => t.replace(/[\\&%$#_{}~^]/g, c => latexSpecial[c] ?? `\\${c}`), t => `\\textit{${t}}`);

export const toMarkdown = (runs: Run[]): string =>
    format(runs, t => t.replace(/[\\`*_[\]<>]/g, '\\$&'), t => `*${t}*`);

export interface Issue {
    kind: 'consent' | 'field' | 'length' | 'mark' | 'quality';
    message: string;
}

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

export const checkFigure = (
    figure: Figure,
    profile: Profile,
    metadata: Metadata,
    order = panelOrder(figure.layout),
    extras: CaptionExtras = {}
): Issue[] => {
    const issues: Issue[] = [];
    for (const { assetId, letter, index } of letteredPanels(figure, order)) {
        const values = metadata[assetId] ?? {};
        const panel = letter || `Panel ${index + 1}`;
        const id = order[index];
        const crop = cropOf(figure, id, extras.assets);
        for (const mark of figure.panels[id].annotations ?? []) {
            if (mark.type === 'north') continue;
            const name = mark.type === 'text' ? `text "${mark.text ?? ''}"` : mark.type;
            const hidden = !visible(mark, crop);
            if (hidden) issues.push({ kind: 'mark', message: `${panel}: ${name} is hidden by the crop` });
            if (!mark.meaning.trim()) issues.push({ kind: 'mark', message: `${panel}: ${name} has no explanation` });
        }
        const bar = figure.panels[id].scaleBar;
        const calibration = extras.calibrations?.[assetId];
        if (bar && calibration && crop
            && convert(bar.length, bar.unit, calibration.unit) / calibration.unitPerPx > crop.width) {
            issues.push({ kind: 'mark', message: `${panel}: scale bar is longer than the panel` });
        }
        for (const field of profile.fields) {
            const value = values[field.key]?.trim() ?? '';
            if (field.kind === 'consent') {
                if (value === 'no') issues.push({ kind: 'consent', message: `${panel}: consent refused` });
                else if (field.required && value !== 'yes' && value !== 'not-needed') {
                    issues.push({ kind: 'consent', message: `${panel}: consent not recorded` });
                }
            } else if (field.required && !value) {
                issues.push({ kind: 'field', message: `${panel}: ${field.label} is missing` });
            }
        }
    }
    const limit = (label: string, count: number, max: number) => {
        if (max && count > max) issues.push({ kind: 'length', message: `${label} has ${count} words (limit ${max})` });
    };
    limit('Title', words(figure.title), profile.limits.titleWords);
    limit('Legend', words(toPlain(buildCaption(figure, profile, metadata, order, extras))), profile.limits.legendWords);
    // The legend tells marks apart by colour name, so two shades must not share one.
    const shades = new Map<string, Set<string>>();
    for (const panel of Object.values(figure.panels)) {
        for (const mark of panel.annotations ?? []) {
            if (mark.type === 'text' || mark.type === 'north' || !mark.meaning.trim()) continue;
            const name = `${colorName(mark.color)} ${plural[mark.type]}`;
            shades.set(name, (shades.get(name) ?? new Set()).add(colorHex(mark.color).slice(0, 7).toLowerCase()));
        }
    }
    for (const [name, used] of shades) {
        if (used.size > 1) issues.push({ kind: 'mark', message: `Different colours are all called "${name}" in the legend` });
    }

    return issues;
};
