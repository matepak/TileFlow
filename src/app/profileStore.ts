import { parseProfile, type Profile } from '../figure/profile';

const KEY = 'tileflow-profiles';

export const loadProfiles = (): Profile[] => {
    try {
        const list: unknown[] = JSON.parse(localStorage.getItem(KEY) ?? '[]');
        return list.map(parseProfile);
    } catch {
        return [];
    }
};

export const saveProfile = (profile: Profile): Profile[] => {
    const list = [...loadProfiles().filter(p => p.id !== profile.id), profile];
    localStorage.setItem(KEY, JSON.stringify(list));
    return list;
};
