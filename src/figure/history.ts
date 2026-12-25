import type { Project } from './types';

export interface History {
    past: Project[];
    present: Project;
    future: Project[];
    /** Key of the last change; repeats merge into one undo step (sliders, typing). */
    key: string | null;
}

export type HistoryAction =
    | { type: 'change'; update: (project: Project) => Project; key?: string }
    | { type: 'load'; project: Project }
    | { type: 'undo' }
    | { type: 'redo' };

export const initHistory = (project: Project): History => ({ past: [], present: project, future: [], key: null });

export const historyReducer = (state: History, action: HistoryAction): History => {
    const { past, present, future } = state;
    switch (action.type) {
        case 'change': {
            const next = action.update(present);
            if (next === present) return state;
            const merge = action.key !== undefined && action.key === state.key;
            return {
                past: merge ? past : [...past.slice(-99), present],
                present: next,
                future: [],
                key: action.key ?? null,
            };
        }
        case 'load':
            return initHistory(action.project);
        case 'undo':
            return past.length === 0 ? state
                : { past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future], key: null };
        case 'redo':
            return future.length === 0 ? state
                : { past: [...past, present], present: future[0], future: future.slice(1), key: null };
    }
};
