// Hunters in URLs (?view={key}, ?edit={key}): the key is the hunter's title as words,
// "Dave-Johnson-the-Spell-Slinger", plus the start of its uid if another saved hunter has the
// same title ("...-Spell-Slinger-33a3f8"). A hunter without a name uses its uid.
// A URL may also give the uid, or any start of a key ("Dave-John").
import { hunterTitle } from '@/Hunter';

// quotes and backticks are dropped, joining the words they're in ("Could've" -> "Couldve")
const re_quote = /['‘’‛"“”„‟«»‹›`]/g;
// anything between words
const re_separator = /[^\p{L}\p{N}]+/u;

// uid characters added to a key shared with another hunter
const UID_PREFIX_LENGTH = 6;

/**
 * The words of some text, for a key: "Dave Johnson the Spell-Slinger" -> Dave, Johnson, the,
 * Spell, Slinger.
 * @param {string} text - a title, or a key from a URL
 * @returns {string[]} the words
 */
const wordsOf = (text) => text.replace(re_quote, '').split(re_separator).filter(Boolean);

/**
 * Text as a key, for comparing: "Dave Johnson" and "dave-johnson" -> "dave-johnson".
 * @param {string} text - a key or title
 * @returns {string} lowercase words joined by "-"
 */
const normalized = (text) => wordsOf(text).join('-').toLowerCase();

/**
 * A hunter's title as a key: "Dave-Johnson-the-Spell-Slinger"; "" without a name.
 * @param {{ name: string, playbook_name: string }} hunter - a hunter, or its saved data
 * @returns {string} the words of the title, as written, joined by "-"
 */
const titleKey = (hunter) => {
    if (!wordsOf(hunter.name ?? '').length) {
        return '';
    }
    return wordsOf(hunterTitle(hunter.name, hunter.playbook_name)).join('-');
};

/**
 * Each hunter's key: its title key, with the start of its uid if another hunter has the same
 * title key; its uid if it has no name.
 * @param {{ uid: string, name: string, playbook_name: string }[]} hunters - all saved hunters
 * @returns {Map<string, string>} uid -> key
 */
const routeKeys = (hunters) => {
    const titles = new Map(hunters.map((h) => [h.uid, titleKey(h)]));
    const counts = new Map();
    for (const title of titles.values()) {
        counts.set(normalized(title), (counts.get(normalized(title)) ?? 0) + 1);
    }
    return new Map([...titles].map(([uid, title]) => {
        if (!title) {
            return [uid, uid];
        }
        const shared = counts.get(normalized(title)) > 1;
        return [uid, shared ? `${title}-${uid.slice(0, UID_PREFIX_LENGTH)}` : title];
    }));
};

/**
 * The hunters a key from a URL names: the one with that uid or key, otherwise every hunter
 * whose key starts with it (ignoring case and punctuation).
 * @param {string} query - from the URL: "Dave-John", "dave johnson", a uid...
 * @param {{ uid: string, name: string, playbook_name: string }[]} hunters - all saved hunters
 * @returns {string[]} the uids matched
 */
const matchRoute = (query, hunters) => {
    const keys = routeKeys(hunters);
    if (keys.has(query)) {
        return [query];
    }
    const wanted = normalized(query);
    if (!wanted) {
        return [];
    }
    const exact = [...keys].filter(([, key]) => normalized(key) === wanted);
    if (exact.length === 1) {
        return [exact[0][0]];
    }
    return [...keys].filter(([, key]) => normalized(key).startsWith(wanted)).map(([uid]) => uid);
};

export { titleKey, routeKeys, matchRoute };
