import { useCallback, useEffect, useState } from 'react';
import { House, Moon, Plus, Settings, Sun, X } from 'lucide-react';
import { readProjectFile } from '../figure/projectFile';
import { newId, type Assets, type Project } from '../figure/types';
import './app.css';
import Editor from './Editor';
import Home from './Home';
import PreferencesDialog from './PreferencesDialog';
import { useTheme } from './theme';

export interface OpenTab {
    id: string;
    name: string;
    /** Content of a file just opened; other tabs load from storage. */
    initial?: { project: Project; assets: Assets };
}

const App = () => {
    const [tabs, setTabs] = useState<OpenTab[]>([]);
    const [active, setActive] = useState<string | null>(null);
    const [theme, toggleTheme] = useTheme();
    const [preferences, setPreferences] = useState(false);

    useEffect(() => {
        const shortcut = (event: KeyboardEvent) => {
            if (!(event.ctrlKey || event.metaKey) || event.key !== ',') return;
            event.preventDefault();
            setPreferences(true);
        };
        window.addEventListener('keydown', shortcut);
        return () => window.removeEventListener('keydown', shortcut);
    }, []);
    const themeLabel = theme === 'dark' ? 'Use light theme' : 'Use dark theme';

    const openTab = (tab: OpenTab) => {
        setTabs(current => (current.some(t => t.id === tab.id) ? current : [...current, tab]));
        setActive(tab.id);
    };
    const closeTab = (id: string) => {
        setTabs(current => current.filter(t => t.id !== id));
        setActive(current => (current === id ? null : current));
    };
    const rename = useCallback((id: string, name: string) => setTabs(current =>
        current.some(t => t.id === id && t.name !== name)
            ? current.map(t => (t.id === id ? { ...t, name } : t))
            : current), []);

    const newProject = () => openTab({ id: newId(), name: 'Untitled' });
    const openFile = async (file: File) => {
        try {
            const initial = await readProjectFile(file);
            // A file always becomes its own project, so nothing open is replaced.
            openTab({ id: newId(), name: initial.project.name, initial });
        } catch (error) {
            alert((error as Error).message);
        }
    };

    return (
        <div className="shell">
            <div className="tabbar">
                <button className="icon" aria-label="Home" title="Home" aria-pressed={active === null} onClick={() => setActive(null)}>
                    <House size={16} />
                </button>
                <div role="tablist" aria-label="Open projects">
                    {tabs.map(tab => (
                        <div key={tab.id} className={`doc-tab ${tab.id === active ? 'active' : ''}`}>
                            <button role="tab" aria-selected={tab.id === active} onClick={() => setActive(tab.id)}>{tab.name}</button>
                            <button className="icon" aria-label={`Close ${tab.name}`} onClick={() => closeTab(tab.id)}>
                                <X size={14} />
                            </button>
                        </div>
                    ))}
                </div>
                <button className="icon" aria-label="New tab" title="New project" onClick={newProject}><Plus size={16} /></button>
                <button className="icon theme-toggle" aria-label={themeLabel} title={themeLabel} onClick={toggleTheme}>
                    {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                </button>
                <button className="icon" aria-label="Preferences" title="Preferences (Ctrl+,)" onClick={() => setPreferences(true)}>
                    <Settings size={16} />
                </button>
            </div>

            {active === null && (
                <Home onOpen={openTab} onNew={newProject} onFile={openFile} onDeleted={closeTab}
                    onSettings={() => setPreferences(true)} />
            )}
            {/* Open editors stay mounted, so each keeps its undo history. */}
            {tabs.map(tab => (
                <Editor key={tab.id} tab={tab} active={tab.id === active} onRename={rename} onFile={openFile} />
            ))}
            {preferences && <PreferencesDialog onClose={() => setPreferences(false)} />}
        </div>
    );
};

export default App;
