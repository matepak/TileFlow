import { useEffect, useState } from 'react';
import { Clock, FilePlus2, FolderOpen, Search, Settings, Trash2 } from 'lucide-react';
import { deleteProject, listProjects, STORED_EVENT, type ProjectSummary } from '../figure/storage';
import { FileButton } from './controls';

interface Props {
    onOpen: (tab: { id: string; name: string }) => void;
    onNew: () => void;
    onFile: (file: File) => void;
    onDeleted: (id: string) => void;
    onSettings: () => void;
}

const when = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

const Home = ({ onOpen, onNew, onFile, onDeleted, onSettings }: Props) => {
    const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
    const [error, setError] = useState('');
    const [query, setQuery] = useState('');

    useEffect(() => {
        const refresh = () => listProjects().then(setProjects, (e: Error) => setError(e.message || 'Stored work could not be read'));
        refresh();
        window.addEventListener(STORED_EVENT, refresh);
        return () => window.removeEventListener(STORED_EVENT, refresh);
    }, []);

    const remove = async ({ id, name }: ProjectSummary) => {
        if (!confirm(`Delete "${name}" from this browser? This cannot be undone.`)) return;
        onDeleted(id);
        try {
            await deleteProject(id);
        } catch {
            setError('The project could not be deleted');
        }
    };

    const shown = projects?.filter(p => p.name.toLowerCase().includes(query.trim().toLowerCase()));

    return (
        <div className="home">
            <nav className="home-side">
                <span className="home-item active"><Clock size={16} /> Recent</span>
                <p className="hint">Projects are kept in this browser. Save a project file to back it up or move it.</p>
                <button className="home-settings" onClick={onSettings}><Settings size={16} /> Settings</button>
            </nav>
            <main className="home-main">
                <div className="home-bar">
                    <label className="search">
                        <Search size={16} />
                        <input type="search" aria-label="Search projects" placeholder="Search recent projects…"
                            value={query} onChange={e => setQuery(e.target.value)} />
                    </label>
                    <FileButton label="Open file" accept=".tileflow" onFiles={([file]) => onFile(file)}>
                        <FolderOpen size={16} />
                    </FileButton>
                    <button onClick={onNew}><FilePlus2 size={16} /> New project</button>
                </div>
                <h2>Recent projects</h2>
                <p className="hint">Continue working on a figure or start a new one.</p>
                {error && <p role="alert">{error}</p>}
                {shown && shown.length === 0 && <p className="hint">{query ? 'Nothing matches.' : 'No projects yet.'}</p>}
                <ul className="cards">
                    {shown?.map(project => (
                        <li key={project.id} className="card">
                            <button className="card-open" aria-label={`Open ${project.name}`}
                                onClick={() => onOpen({ id: project.id, name: project.name })}>
                                <span className="thumb">
                                    {project.thumbnail ? <img src={project.thumbnail} alt="" /> : <FilePlus2 size={28} />}
                                </span>
                                <strong>{project.name}</strong>
                                <span className="hint">{when.format(project.updated)}</span>
                            </button>
                            <button className="icon card-delete" aria-label={`Delete ${project.name}`} onClick={() => remove(project)}>
                                <Trash2 size={14} />
                            </button>
                        </li>
                    ))}
                </ul>
            </main>
        </div>
    );
};

export default Home;
