import { useState } from 'react';
import { builtInProfiles, parseProfile, type Profile } from '../figure/profile';
import { newId } from '../figure/types';
import { downloadBlob } from '../utils/downloadBlob';
import { FileButton } from './controls';
import ProfileEditor from './ProfileEditor';
import { loadProfiles, saveProfile } from './profileStore';

const ProfileSettings = ({ profile, onUse }: { profile: Profile; onUse: (profile: Profile) => void }) => {
    const [saved, setSaved] = useState(loadProfiles);
    const [editing, setEditing] = useState(false);
    const options = [...builtInProfiles, ...saved.filter(p => p.id !== profile.id)];
    if (!options.some(p => p.id === profile.id)) options.push(profile);
    const builtIn = builtInProfiles.some(p => p.id === profile.id);

    const importProfile = async ([file]: File[]) => {
        try {
            const imported = parseProfile(JSON.parse(await file.text()));
            // A shared file must not pose as a built-in.
            onUse(builtInProfiles.some(p => p.id === imported.id) ? { ...imported, id: newId() } : imported);
        } catch {
            alert('This is not a valid profile file');
        }
    };

    return (
        <section>
            <h2>Field and journal</h2>
            <div className="field">
                <label htmlFor="profile">Profile</label>
                <select id="profile" value={profile.id}
                    onChange={event => onUse(options.find(p => p.id === event.target.value)!)}>
                    {options.map(p => <option key={p.id} value={p.id}>{p.id === profile.id ? profile.name : p.name}</option>)}
                </select>
            </div>
            <div className="buttons">
                <button onClick={() => setEditing(true)}>Edit profile</button>
                <button onClick={() => setSaved(saveProfile(profile))} disabled={builtIn}>Keep in this browser</button>
                <button onClick={() => downloadBlob(
                    new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' }), 'profile.json')}>
                    Export profile
                </button>
                <FileButton label="Import profile" accept=".json" onFiles={importProfile} />
            </div>
            {editing && (
                <ProfileEditor profile={profile} onClose={() => setEditing(false)}
                    onApply={next => { onUse(next); setEditing(false); }} />
            )}
        </section>
    );
};

export default ProfileSettings;
