import { Hunter, hunterTitle } from '@/Hunter';
import { hunterState, picksUnder } from '@/HunterState';
import { TEXTBOX, optionsOf } from '@/PlaybookData';

// Each hunter is stored under its own key, so saving one doesn't rewrite the rest.
const PREFIX = 'motw-sheet.hunter.';

// What the sheet shows, for anyone reading the file (DESIGN.md: "full" version, so full
// objects). A move or feature with options gets `selected`: what's selected from those
// options, from any source (Combat Magic: getting_started and improvements). Written like
// stored choices, relative to the object ("@bases.blast"). Ignored when loading.
const computedFor = (hunter) => {
    const state = hunterState(hunter);
    const withSelected = ({ node, path }) => {
        const written = new Map(optionsOf(`@${path}`, hunter.playbook)
            .map((entry) => [entry.path, entry.written]));
        const writtenOf = (pick) => {
            if (pick.path) {
                return written.get(pick.path) ?? `@${pick.path}`;
            }
            return pick.literal ? pick.text : { ref: TEXTBOX, text: pick.text };
        };
        const selected = picksUnder(state, path).map(writtenOf);
        const crossed = state.crosses.filter((c) => c.path.startsWith(`${path}.`)).map(writtenOf);
        return {
            ...node,
            ...(selected.length && { selected }),
            ...(crossed.length && { crossed }),
        };
    };
    return {
        ratings: state.ratings,
        moves: state.moves.map(withSelected),
        gear: [...state.gear.map((item) => item.node), ...hunter.extra_gear],
        features: state.features.map(withSelected),
    };
};

/**
 * A hunter's choices without the write-ins still being written (empty): removed from lists,
 * and a replacement being written in goes back to unreplaced.
 * @param {*} node
 * @returns {*}
 */
const withoutEmptyWriteIns = (node) => {
    const empty = (value) => value?.ref === TEXTBOX && value.text === '';
    if (Array.isArray(node)) {
        return node.filter((value) => !empty(value))
            .map((value) => (empty(value?.with) ? value.ref : withoutEmptyWriteIns(value)));
    }
    if (node && typeof node === 'object') {
        return Object.fromEntries(Object.entries(node)
            .map(([key, value]) => [key, withoutEmptyWriteIns(value)]));
    }
    return node;
};

/**
 * The hunter as saved: its own data, `updated`, the computed view, then the playbook last
 * (as a copy, it's most of the file).
 * @param {Hunter} hunter
 * @param {object} [options]
 * @param {boolean} [options.playbookRef] the playbook as a reference to its file
 *     ("@the_spellslinger"), or false for the hunter's own copy ("full")
 * @param {boolean} [options.computed] include `computed` (loading recomputes it)
 * @returns {object}
 */
const toSaved = (hunter, { playbookRef = true, computed = true } = {}) => {
    // eslint-disable-next-line no-unused-vars
    const { base_playbook: playbook, updated, ...own } = withoutEmptyWriteIns(
        JSON.parse(JSON.stringify(hunter)));
    const saved = {};
    for (const [key, value] of Object.entries(own)) {
        saved[key] = value;
        if (key === 'created') {
            saved.updated = new Date().toISOString();
        }
    }
    if (computed) {
        saved.computed = computedFor(hunter);
    }
    saved.playbook = playbookRef ? `@${playbook.id}` : playbook;
    return saved;
};

const saveHunter = (hunter) => {
    localStorage.setItem(PREFIX + hunter.uid, JSON.stringify(toSaved(hunter)));
};

// Null if there's no such hunter, or it was saved in an older format.
const loadHunter = (uid) => {
    const json = localStorage.getItem(PREFIX + uid);
    return json ? Hunter.fromJSON(JSON.parse(json)) : null;
};

/**
 * A saved hunter's data as stored, or null if it isn't JSON.
 * @param {string} key - its localStorage key
 * @returns {object | null}
 */
const readSaved = (key) => {
    try {
        return JSON.parse(localStorage.getItem(key));
    } catch {
        return null;
    }
};

// Every saved hunter: { uid, hunter }, or { uid, label, problem } for one that can't be loaded:
// an older format, or anything wrong with it (an unknown playbook...). Migrating old saves isn't
// MVP (docs/Roadmap.md); they can only be deleted.
const listHunters = () => {
    const entries = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key.startsWith(PREFIX)) {
            continue;
        }
        const uid = key.slice(PREFIX.length);
        const data = readSaved(key);
        const label = hunterTitle(data?.name, data?.playbook_name);
        try {
            const hunter = loadHunter(uid);
            entries.push(hunter ? { uid, hunter } : { uid, label, problem: 'old format' });
        } catch (error) {
            console.error(error);
            entries.push({ uid, label, problem: `can't load: ${error.message}` });
        }
    }
    return entries;
};

/**
 * The name and playbook of every saved hunter, for URLs (Routes.js), without loading them.
 * @returns {{ uid: string, name: string, playbook_name: string }[]}
 */
const savedTitles = () => {
    const titles = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key.startsWith(PREFIX)) {
            const data = readSaved(key);
            const uid = key.slice(PREFIX.length);
            titles.push({ uid, name: data?.name, playbook_name: data?.playbook_name });
        }
    }
    return titles;
};

const deleteHunter = (uid) => {
    localStorage.removeItem(PREFIX + uid);
};

/**
 * Offer text to the user as a JSON file.
 * @param {string} text - the file's contents
 * @param {string} name - the file name, without `.json`
 * @returns {void}
 */
const downloadJson = (text, name) => {
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
};

const exportHunter = (hunter) => {
    downloadJson(JSON.stringify(toSaved(hunter), null, 2), hunter.toString());
};

/**
 * Download a saved hunter exactly as it's stored, in any format version.
 * @param {string} uid - the hunter's uid
 * @param {string} name - the file name, without `.json`
 * @returns {void}
 */
const downloadSaved = (uid, name) => {
    downloadJson(localStorage.getItem(PREFIX + uid), name);
};

// Returns the imported hunter, or null if the user declined to overwrite.
// Throws if the file isn't a hunter.
const importHunter = async (file) => {
    const data = JSON.parse(await file.text());
    if (!data.uid || !data.playbook) {
        throw new Error(`${file.name} is not a hunter file`);
    }
    const hunter = Hunter.fromJSON(data);
    if (!hunter) {
        throw new Error(`${file.name} was saved by an older version of the app`);
    }
    const existing = loadHunter(hunter.uid);
    if (existing && !confirm(`Overwrite the saved copy of ${existing.toString()}?`)) {
        return null;
    }
    saveHunter(hunter);
    return hunter;
};

export {
    toSaved, saveHunter, loadHunter, listHunters, savedTitles, deleteHunter,
    exportHunter, downloadSaved, importHunter,
};
