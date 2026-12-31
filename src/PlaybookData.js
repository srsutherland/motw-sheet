import { toRaw } from 'vue';
import { files } from '@/Playbooks';

// Ids, paths, and references for playbook data (see docs/Schema Notes.md).
// Nothing here modifies the data it reads. Works on raw objects, so a reactive
// hunter's playbook copy and the same object unwrapped index the same way.

const TEXTBOX = '@textbox';

// Auto id from a name: "Could've Been Worse" -> "couldve_been_worse"
const slug = (name) => name.toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

const idOf = (node) => node.id ?? (node.name ? slug(node.name) : null);

// Things that can be placed on a hunter; anything else with options is a container.
const PLACEABLE = new Set(['move', 'basic_move', 'feature', 'gear']);

// Per data file (or hunter's copy of a playbook): path -> node, and node -> path.
// Paths follow ids, not JSON keys: "the_spellslinger.combat_magic.bases.blast". (An object at
// the root without an id goes by its key: "the_spellslinger.ratings_base".)
const indexes = new WeakMap();

const indexOf = (root) => {
    root = toRaw(root);
    let index = indexes.get(root);
    if (index) {
        return index;
    }
    index = { byPath: new Map(), pathOf: new WeakMap() };
    const walk = (node, path, key) => {
        if (Array.isArray(node)) {
            node.forEach((child) => walk(child, path));
            return;
        }
        if (!node || typeof node !== 'object') {
            return;
        }
        const id = node === root ? root.id : idOf(node) ?? key;
        if (id) {
            path = path ? `${path}.${id}` : id;
            index.byPath.set(path, node);
            index.pathOf.set(node, path);
        }
        for (const [name, value] of Object.entries(node)) {
            if (typeof value === 'object') {
                walk(value, path, node === root ? name : undefined);
            }
        }
    };
    walk(root, '');
    indexes.set(root, index);
    return index;
};

// The file a namespace refers to. A hunter's own playbook copy wins over the library's.
const fileFor = (namespace, root) => (root?.id === namespace ? toRaw(root) : files.get(namespace));

const lookup = (path, root) => {
    const file = fileFor(path.split('.')[0], root);
    return file ? indexOf(file).byPath.get(path) ?? null : null;
};

// The basic move a [[wikilink]] names: "kick some ass" -> Kick Some Ass (or null)
const basicMoveNamed = (name) => lookup(`basic_moves.${slug(name)}`);

const pathOf = (node, root) => {
    node = toRaw(node);
    if (root) {
        const path = indexOf(root).pathOf.get(node);
        if (path) {
            return path;
        }
    }
    for (const file of files.values()) {
        const path = indexOf(file).pathOf.get(node);
        if (path) {
            return path;
        }
    }
    return null;
};

// Absolute path for a reference written inside `root` (a playbook), in the object `self`.
// Root-relative unless the first segment is a known namespace (a playbook id, basic_moves).
const refPath = (ref, root, self) => {
    if (ref === '@this') {
        return pathOf(self, root);
    }
    const path = ref.slice(1);
    const first = path.split('.')[0];
    if (files.has(first) || first === root?.id || !root) {
        return path;
    }
    return `${root.id}.${path}`;
};

const resolve = (ref, root, self) => {
    if (ref === '@this') {
        return toRaw(self);
    }
    return lookup(refPath(ref, root, self), root);
};

/**
 * Whether a reference leads somewhere: to an object, or to a plain-string option by its auto id
 * ("Fighting arts": `@sect.good_traditions.fighting_arts`).
 * @param {string} ref - the reference
 * @param {object} root - the playbook it's relative to
 * @param {object} self - the object it's written in
 * @returns {boolean}
 */
const leadsSomewhere = (ref, root, self) => {
    if (resolve(ref, root, self)) {
        return true;
    }
    const path = refPath(ref, root, self);
    const at = path.lastIndexOf('.');
    return (lookup(path.slice(0, at), root)?.options ?? [])
        .some((option) => typeof option === 'string' && !option.startsWith('@')
            && slug(option) === path.slice(at + 1));
};

const isContainer = (node) => node && typeof node === 'object' && Array.isArray(node.options)
    && !PLACEABLE.has(node.type);

/**
 * Whether an option is a sub-list, e.g. Combat Magic's bases. (An option with its own choice,
 * like Pure Drive, isn't one.)
 * @param {object} option
 * @returns {boolean}
 */
const isSubList = (option) => option.type === undefined && Array.isArray(option.options)
    && !option.choose;

// The options a `from` reference offers, flattened, each with the sub-list it came from.
// Entries: { key, path, node, group, written }, { key, textbox: true, group, written },
// or { key, literal: true, text, group, written } for a plain string option
// `written` is how a choice of it is stored (docs/Schema Notes.md: "Hunter JSON"): relative
// to the container ("@bases.blast"), or as written in the container if the option is itself
// a reference ("@basic_moves.use_magic.heal"), or absolute for "@*." lists.
const optionsOf = (ref, root, self) => {
    if (ref.startsWith('@*.')) {
        // e.g. "@*.moves": that list in every other playbook
        const id = ref.slice(3);
        return [...files.values()]
            .filter((file) => file.type === 'playbook' && file.id !== root.id)
            .flatMap((file) => optionsOf(`@${file.id}.${id}`, root, self)
                .map((entry) => ({
                    ...entry,
                    group: entry.group ?? file.name,
                    written: entry.path ? `@${entry.path}` : entry.written,
                })));
    }
    const container = resolve(ref, root, self);
    if (!container?.options) {
        return [];
    }
    const containerPath = pathOf(container, root);
    const relative = (path) => (path.startsWith(`${containerPath}.`)
        ? `@${path.slice(containerPath.length + 1)}`
        : `@${path}`);
    const entries = [];
    let textboxes = 0;
    const add = (options, group) => {
        for (const option of options) {
            if (option === TEXTBOX) {
                entries.push({ key: `${TEXTBOX}#${textboxes++}`, textbox: true, group, written: TEXTBOX });
            } else if (typeof option === 'string' && !option.startsWith('@')) {
                // a plain value, stored as written ("Always this way", "hunger")
                entries.push({ key: `"${option}"`, literal: true, text: option, group, written: option });
            } else if (typeof option === 'string') {
                const node = resolve(option, root, self);
                if (node) {
                    const path = refPath(option, root, self);
                    entries.push({ key: path, path, node, group, written: option });
                }
            } else if (isSubList(option)) {
                add(option.options, option);
            } else {
                const path = pathOf(option, root);
                entries.push({ key: path, path, node: option, group, written: relative(path) });
            }
        }
    };
    add(container.options, null);
    return entries;
};

// A copy of a playbook (or a part of it) with one more option in a list. Only what holds the
// list is copied; the rest is shared.
const withOption = (node, list, option) => {
    if (node === list) {
        return { ...node, options: [...node.options, option] };
    }
    if (!node || typeof node !== 'object') {
        return node;
    }
    const entries = Object.entries(node);
    const copies = entries.map(([, value]) => withOption(value, list, option));
    if (copies.every((copy, i) => copy === entries[i][1])) {
        return node;
    }
    return Array.isArray(node)
        ? copies
        : Object.fromEntries(entries.map(([key], i) => [key, copies[i]]));
};

// Playbook -> its last { usermods, result }: the same object until the usermods change
const additions = new WeakMap();

/**
 * A playbook with what usermods `add` to its lists (docs/Schema Notes.md: "Usermods"). The
 * playbook itself isn't changed.
 * @param {object} playbook
 * @param {object[]} usermods - of any kind
 * @returns {object} the playbook itself, if nothing is added
 */
const withAdditions = (playbook, usermods) => {
    const base = toRaw(playbook);
    const adding = usermods.map(toRaw).filter((usermod) => usermod.to !== undefined);
    if (!adding.length) {
        return base;
    }
    const last = additions.get(base);
    if (last?.usermods.length === adding.length
        && last.usermods.every((usermod, i) => usermod === adding[i])) {
        return last.result;
    }
    const result = adding.reduce((so_far, { add, to }) => {
        const list = resolve(to, so_far);
        return list?.options ? withOption(so_far, list, add) : so_far;
    }, base);
    additions.set(base, { usermods: adding, result });
    return result;
};

// "@..." in an on_edit / on_view override stands for the object's own value.
const SPLICE = '@...';

// One of an object's keys as shown on a page ("edit" or "view"): `on_edit` / `on_view`
// override its keys, e.g. a shorter description once the choice is made.
const onPage = (node, key, page) => {
    const base = node?.[key];
    const override = node?.[`on_${page}`]?.[key];
    if (!Array.isArray(override)) {
        return override ?? base;
    }
    return override.flatMap((part) => (part === SPLICE ? [].concat(base ?? []) : [part]));
};

export {
    TEXTBOX, PLACEABLE, SPLICE, onPage, slug, idOf, indexOf, lookup, basicMoveNamed, pathOf,
    refPath, resolve, leadsSomewhere, withAdditions, isContainer, isSubList, optionsOf,
};
