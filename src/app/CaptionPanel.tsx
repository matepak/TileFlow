import { useState } from 'react';
import { buildCaption, checkFigure, toHtml, toLatex, toMarkdown, toPlain, type CaptionExtras, type Issue } from '../figure/caption';
import { letterFor } from '../figure/compose';
import { importMetadata, toCsv } from '../figure/csv';
import { panelOrder } from '../figure/model';
import type { Profile } from '../figure/profile';
import type { Assets, Figure, Metadata } from '../figure/types';
import { copy } from './clipboard';
import { FileButton } from './controls';

interface Props {
    figure: Figure;
    order?: string[];
    extras: CaptionExtras;
    printIssues: Issue[];
    profile: Profile;
    metadata: Metadata;
    assets: Assets;
    onText: (patch: Partial<Pick<Figure, 'title' | 'note'>>, key: string) => void;
    onImport: (metadata: Metadata) => void;
}

const CaptionPanel = ({ figure, order = panelOrder(figure.layout), extras, printIssues, profile, metadata, assets, onText, onImport }: Props) => {
    const [status, setStatus] = useState('');
    const runs = buildCaption(figure, profile, metadata, order, extras);
    const issues = [...checkFigure(figure, profile, metadata, order, extras), ...printIssues];
    const panels = order.map((id, index) => ({
        asset: assets[figure.panels[id].assetId],
        letter: letterFor(index, figure.style.letterStyle) || String(index + 1),
    }));
    const ready = panels.every(panel => panel.asset);

    const table = () => toCsv([
        ['panel', 'file', ...profile.fields.map(f => f.key)],
        ...panels.map(({ asset, letter }) =>
            [letter, asset.name, ...profile.fields.map(f => metadata[asset.id]?.[f.key] ?? '')]),
    ]);
    const altText = () => `${figure.name} ${figure.title}`.trim() + `. Figure with ${panels.length} panel(s). `
        + panels.map(({ asset, letter }) => {
            const values = metadata[asset.id] ?? {};
            const what = values.description || values.object || values.localName || values.taxon || asset.name;
            return `${letter}: ${what}`;
        }).join('; ') + '.';

    const copyAs = async (label: string, text: string, html?: string) =>
        setStatus((await copy(text, html)) ? `Copied ${label}` : 'Copying is blocked by the browser');

    const importCsv = async ([file]: File[]) => {
        try {
            const names = Object.fromEntries(Object.values(assets).map(a => [a.id, a.name]));
            const result = importMetadata(await file.text(), profile, names, metadata);
            onImport(result.metadata);
            setStatus(['Imported.',
                result.unmatched.length ? `No image named: ${result.unmatched.join(', ')}.` : '',
                result.ignored.length ? `Unknown columns: ${result.ignored.join(', ')}.` : ''].join(' ').trim());
        } catch (error) {
            setStatus((error as Error).message);
        }
    };

    return (
        <section className="caption-panel" aria-label="Caption">
            <div className="field">
                <label htmlFor="caption-title">Title</label>
                <input id="caption-title" type="text" value={figure.title}
                    onChange={event => onText({ title: event.target.value }, 'title')} />
            </div>
            <div className="field">
                <label htmlFor="caption-note">Note</label>
                <input id="caption-note" type="text" value={figure.note} placeholder="Arrows indicate…"
                    onChange={event => onText({ note: event.target.value }, 'note')} />
            </div>
            <p className="caption">
                {runs.map((run, i) => (run.italic ? <i key={i}>{run.text}</i> : <span key={i}>{run.text}</span>))}
            </p>
            {issues.length > 0 && (
                <ul className="issues" aria-label="Warnings">
                    {issues.map((issue, i) => <li key={i}>{issue.message}</li>)}
                </ul>
            )}
            <div className="buttons">
                <button onClick={() => copyAs('caption', toPlain(runs), toHtml(runs))}>Copy caption</button>
                <button onClick={() => copyAs('LaTeX', toLatex(runs))}>Copy LaTeX</button>
                <button onClick={() => copyAs('Markdown', toMarkdown(runs))}>Copy Markdown</button>
                <button onClick={() => copyAs('alt text', altText())} disabled={!ready}>Copy alt text</button>
                <button onClick={() => copyAs('table', table())} disabled={!ready}>Copy table (CSV)</button>
                <FileButton label="Import CSV" accept=".csv,.tsv,.txt" onFiles={importCsv} />
            </div>
            <p className="hint" aria-live="polite">{status}</p>
        </section>
    );
};

export default CaptionPanel;
