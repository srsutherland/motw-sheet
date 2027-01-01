import { toRaw } from 'vue';
import {
    asList, boonOf, makeRecord, makeStepRecord, refOf, rulesOf, stepsOf,
} from '@/Hunter';
import { countBlanks, emptyBlanks } from '@/Markdown';
import { basicMoves, files } from '@/Playbooks';
import {
    TEXTBOX, PLACEABLE, isContainer, lookup, optionsOf, pathOf, refPath, resolve, slug,
} from '@/PlaybookData';

// Everything about a hunter that's computed from its choices rather than stored
// (see docs/Schema Notes.md: "Getting started", "Choosing", "Placement", "Hunter JSON").

const RATINGS = ['charm', 'cool', 'sharp', 'tough', 'weird'];
const verbOf = (rule) => rule.verb;

// The number a rule asks for, whatever its verb.
const countOf = (rule) => rule.count;

// The improvement lists: basic, advanced, mythic
const improvementListsOf = (playbook) => playbook.improvements?.options ?? [];

const findImprovement = (playbook, id) => {
    for (const list of improvementListsOf(playbook)) {
        const found = list.options.find((option) => option.id === id);
        if (found) {
            return { improvement: found, list };
        }
    }
    return null;
};

const isText = (stored) => stored?.ref === TEXTBOX;

/**
 * Whether a stored choice is of this option: the same reference, or the same free text.
 * @param {string|object} choice - as stored
 * @param {string|object} written - how the option is written ({ ref: "@textbox", text }: free text)
 * @returns {boolean}
 */
const isChoiceOf = (choice, written) => (isText(written)
    ? isText(choice) && choice.text === written.text
    : refOf(choice) === written);

// What a `replace` choice replaces: { ref, with } -> its ref; free text keeps its text.
const replacedOf = (stored) => {
    if (typeof stored === 'string') {
        return stored;
    }
    return isText(stored) ? { ref: TEXTBOX, text: stored.text } : stored.ref;
};

// A taken improvement's playbook definition, from its reference ("@improvements.basic.weird").
const improvementOf = (playbook, taken) => {
    const node = resolve(refOf(taken), playbook);
    return node ? findImprovement(playbook, node.id) : null;
};

// How the hunter refers to an improvement: root-relative ("@improvements.advanced.any_rating")
const improvementRef = (playbook, improvement) => `@${pathOf(improvement, playbook)
    .slice(playbook.id.length + 1)}`;

// Boons taken (not counting one being picked right now).
const takenBoons = (h) => (h.boons ?? []).filter((taken) => !taken?.pending);

const re_stepPath = /^[a-z0-9_]+\.getting_started\.[a-z0-9_]+$/;

/**
 * A part's kind, for replacing it with one of the same kind.
 * @param {object} node - the part
 * @param {object} root - the hunter's playbook
 * @returns {'step'|'item'|null} a getting_started step, an item placed on a hunter, or neither
 */
const kindOf = (node, root) => {
    if (!node || typeof node !== 'object') {
        return null;
    }
    if (re_stepPath.test(pathOf(node, root) ?? '')) {
        return 'step';
    }
    return PLACEABLE.has(node.type) ? 'item' : null;
};

/**
 * The parts a reference names, themselves (`one_of`, or a `with` reference): for `@*.`, that
 * part in every other playbook.
 * @param {string} ref - the reference
 * @param {object} root - the hunter's playbook
 * @param {object} self - the object the reference is written in
 * @returns {object[]} entries, as optionsOf gives them
 */
const partsNamed = (ref, root, self) => {
    if (ref.startsWith('@*.')) {
        return [...files.values()]
            .filter((file) => file.type === 'playbook' && file.id !== root.id)
            .map((file) => ({ file, node: lookup(`${file.id}.${ref.slice(3)}`) }))
            .filter(({ node }) => node)
            .map(({ file, node }) => {
                const path = pathOf(node);
                return { key: path, path, node, group: file.name, written: `@${path}` };
            });
    }
    const node = resolve(ref, root, self);
    const path = node && refPath(ref, root, self);
    return node ? [{ key: path, path, node, group: null, written: ref }] : [];
};

/**
 * What can replace a usermod's target: its `with` reference, or what its rule offers, of the
 * target's kind.
 * @param {object} usermod - { replace, with }
 * @param {object} root - the hunter's playbook
 * @param {object} self - the boon it's written in
 * @returns {object[]} entries as optionsOf gives them, plus `kind`, and `base`: the file their
 *     references are relative to
 */
const candidatesOf = (usermod, root, self) => {
    const kind = kindOf(resolve(usermod.replace, root, self), root);
    const rule = usermod.with;
    let entries;
    if (typeof rule === 'string') {
        entries = partsNamed(rule, root, self);
    } else if (rule.one_of) {
        entries = partsNamed(rule.one_of, root, self);
    } else {
        entries = optionsOf(rule.from, root, self);
    }
    return entries.filter((entry) => kind && kindOf(entry.node, root) === kind)
        .map((entry) => ({ ...entry, kind, base: lookup(entry.path.split('.')[0], root) }));
};

/**
 * How a replacement is stored once chosen: its reference, or { ref, grant, chosen } when it has
 * grants or choices of its own.
 * @param {object} entry - from candidatesOf
 * @returns {string|object}
 */
const makeReplacementRecord = (entry) => {
    if (entry.kind !== 'step') {
        return makeRecord(entry.written, entry.node);
    }
    const record = makeStepRecord(entry.node, entry.base);
    return Object.keys(record).length ? { ref: entry.written, ...record } : entry.written;
};

/**
 * The hunter's side of a boon's usermods, as taken: a `with` reference is chosen already.
 * @param {object} root - the hunter's playbook
 * @param {object} boon - its definition
 * @returns {{ chosen: Array }[]|null} an entry per usermod, or null if none replaces anything
 */
const makeUsermodRecords = (root, boon) => {
    const usermods = boon.usermods ?? [];
    return usermods.some((usermod) => usermod.replace) ? usermods.map((usermod) => ({
        chosen: typeof usermod.with === 'string'
            ? candidatesOf(usermod, root, boon).map(makeReplacementRecord)
            : [],
    })) : null;
};

/**
 * A boon's usermods that replace something, each with the path it replaces and what replaces it.
 * @param {object} root - the hunter's playbook
 * @param {object} boon - its definition
 * @param {string|object} taken - the hunter's record of it
 * @returns {{ usermod: object, index: number, target: string, with: object[] }[]} `with`: the
 *     candidates chosen (candidatesOf), each with its `record`
 */
const usermodsFor = (root, boon, taken) => (boon?.usermods ?? []).flatMap((usermod, index) => {
    if (!usermod.replace) {
        return [];
    }
    const candidates = candidatesOf(usermod, root, boon);
    const byWritten = new Map(candidates.map((entry) => [entry.written, entry]));
    const fixed = typeof usermod.with === 'string' ? candidates.map(makeReplacementRecord) : [];
    const chosen = taken?.usermods?.[index]?.chosen ?? fixed;
    return {
        usermod,
        index,
        target: refPath(usermod.replace, root, boon),
        with: chosen.filter((record) => byWritten.has(refOf(record)))
            .map((record) => ({ ...byWritten.get(refOf(record)), record })),
    };
});

/**
 * What the hunter's boons replace, by path (a boon being picked included, to preview it).
 * @param {object} h - the hunter
 * @returns {Map<string, { with: object[], source: string, boon: object }>}
 */
const replacementsOf = (h) => {
    const replaced = new Map();
    for (const taken of h.boons ?? []) {
        const boon = boonOf(h.playbook, taken);
        for (const mod of usermodsFor(h.playbook, boon, taken)) {
            replaced.set(mod.target, { with: mod.with, source: refOf(taken) ?? 'boon', boon });
        }
    }
    return replaced;
};

// The hunter's choices for rule i of `holder`, inside `record` (the hunter's side of it).
// One rule: the record itself holds `chosen`. Several: `choose: [{ from, chosen }]`, and the
// nth rule with a given `from` goes with the nth entry with that `from`.
const choiceSet = (record, holder, i) => {
    if (!record || typeof record !== 'object') {
        return null;
    }
    const rules = rulesOf(holder);
    if (rules.length === 1) {
        return record.chosen ? record : null;
    }
    const from = rules[i]?.from;
    const nth = rules.slice(0, i).filter((rule) => rule.from === from).length;
    return (record.choose ?? []).filter((set) => set.from === from)[nth] ?? null;
};

// The hunter-side record of something granted by `holder` (e.g. Tools and Techniques).
const grantRecord = (record, ref) => (record?.grant ?? []).find((g) => refOf(g) === ref);

/**
 * What a holder (a getting_started step) grants that's placed on the sheet, each with the
 * hunter's record of it (for its own choices).
 * @param {object} holder
 * @param {object} record - the hunter's side of the holder
 * @param {object} root - the playbook its references are relative to
 * @returns {{ node: object, path: string, record: object }[]}
 */
const grantsOf = (holder, record, root) => asList(holder.grant)
    .map((ref) => {
        const node = resolve(ref, root, holder);
        return { node, path: pathOf(node, root), record: grantRecord(record, ref) };
    })
    .filter(({ node }) => PLACEABLE.has(node?.type));

// The record a picked option is stored as, inside a choice set (for its own choices).
const pickRecord = (set, written) => set?.chosen.find((c) => typeof c === 'object'
    && c.ref === written) ?? null;

// Pick or unpick an option (an entry from optionsOf), returning the record unpicked (if it was).
// Options with their own choices are stored as { ref, chosen }; `record`: one to pick again.
const toggleChoice = (set, entry, record) => {
    const at = set.chosen.findIndex((choice) => isChoiceOf(choice, entry.written));
    if (at >= 0) {
        return set.chosen.splice(at, 1)[0];
    }
    set.chosen.push(record ?? makeRecord(entry.written, entry.node));
    return null;
};

// `replace`: choose (or unchoose) a pick to replace; stored as written until its replacement is
// set.
const toggleReplaced = (set, written) => {
    const at = set.chosen.findIndex((choice) => isChoiceOf(choice, written));
    if (at >= 0) {
        set.chosen.splice(at, 1);
    } else {
        set.chosen.push(written);
    }
};

// `replace`: set what a chosen pick is replaced with ({ ref, with }); null clears it.
const setReplacement = (set, written, replacement) => {
    const at = set.chosen.findIndex((choice) => isChoiceOf(choice, written));
    const replaced = isText(written) ? written : { ref: written };
    set.chosen.splice(at, 1, replacement ? { ...replaced, with: replacement } : written);
};

// Add a free-text choice to a set (empty while it's being written), returning it.
const addTextChoice = (set, text) => {
    const choice = { ref: TEXTBOX, text };
    set.chosen.push(choice);
    return choice;
};

// Remove a stored choice from a set.
const removeChoice = (set, choice) => {
    const at = set.chosen.indexOf(choice);
    if (at >= 0) {
        set.chosen.splice(at, 1);
    }
};

// Whether a stored choice leads to an option (from optionsOf). One that a boon added doesn't,
// once the boon is gone: it's kept, but does nothing.
const leadsToOption = (choice, options) => isText(choice)
    || options.some((option) => option.written === refOf(choice));

/**
 * Make room in a full choice set for one more, by dropping a choice that leads nowhere.
 * @param {object} set - the hunter's { from, chosen }
 * @param {number} count - how many choices it holds
 * @param {object[]} options - from optionsOf
 * @returns {void}
 */
const makeRoom = (set, count, options) => {
    const at = set.chosen.findIndex((choice) => !leadsToOption(choice, options));
    if (set.chosen.length >= count && at >= 0) {
        set.chosen.splice(at, 1);
    }
};

/**
 * Fill a rule's own choice set from those adding to its count, so that its choices are the
 * ones left when the others stop applying.
 * @param {{ rule: object, set: object }[]} parts - the rule, then those adding to it
 * @returns {void}
 */
const fillFirst = ([own, ...others]) => {
    for (const { set } of others) {
        while (set.chosen.length && own.set.chosen.length < countOf(own.rule)) {
            own.set.chosen.push(set.chosen.shift());
        }
    }
};

// The getting_started rules, step by step, each with its step, the hunter's choice set and the
// absolute path of the container it picks from. A step a boon replaces is one entry, with
// `replacedBy` (the boon), where its first rule would be.
const gettingStartedRules = (h) => {
    const replaced = replacementsOf(h);
    return stepsOf(h.playbook).flatMap((step) => {
        const rules = rulesOf(step).map((rule, index) => ({
            rule,
            index,
            step,
            key: `${step.id}.${index}`,
            set: choiceSet(h.getting_started?.[step.id], step, index),
            container: refPath(rule.from, h.playbook, step),
        }));
        const by = replaced.get(pathOf(step, h.playbook))?.boon;
        return by && rules.length ? [{ ...rules[0], set: null, replacedBy: by }] : rules;
    });
};

// A resolved choice, or a pick, as text
const labelOf = (entry) => {
    // free text is as typed; a plain-string option is playbook text
    if (entry?.text !== undefined) {
        return entry.literal ? emptyBlanks(entry.text) : entry.text;
    }
    return entry?.node?.name ?? (emptyBlanks(entry?.node?.description) || '?');
};

/**
 * A sub-list's name as the heading over its options: "Bases:", "Where are they from?"
 * @param {string} name
 * @returns {string}
 */
const headingOf = (name) => (name.endsWith('?') ? name : `${name}:`);

// What was chosen for a holder's rule i, resolved: [{ node, path, written } | { text }]
// A replacement resolves to { text: "old → new" }.
const chosenForRule = (playbook, holder, record, i) => {
    const rule = rulesOf(holder)[i];
    const options = new Map(optionsOf(rule.from, playbook, holder)
        .map((entry) => [entry.written, entry]));
    const resolved = (choice) => (isText(choice)
        ? { text: choice.text }
        : options.get(refOf(choice)));
    return (choiceSet(record, holder, i)?.chosen ?? [])
        .map((choice) => (verbOf(rule) === 'replace'
            ? { text: `${labelOf(resolved(replacedOf(choice)))} → ${labelOf(resolved(choice.with))}` }
            : resolved(choice)))
        .filter((entry) => entry && entry.text !== '');
};

// What was chosen for all of a holder's rules
const chosenFor = (playbook, holder, record) => rulesOf(holder)
    .flatMap((rule, i) => chosenForRule(playbook, holder, record, i));


// What replaces a usermod's target, as text: "The Divine (Thunder hammer)"
const usermodLabels = (mod) => mod.with.map((entry) => {
    const name = entry.node.name ?? entry.group ?? entry.written;
    const picks = chosenFor(entry.base, entry.node, entry.record).map(labelOf);
    return picks.length ? `${name} (${picks.join(', ')})` : name;
});

// What replaces a boon's targets, as text
const replacementLabels = (root, boon, taken) => usermodsFor(root, boon, taken)
    .flatMap(usermodLabels);

/**
 * Whether a hunter has what a path names: a pick (a plain-string option by its auto id),
 * something gained, or a feature of their own playbook.
 * @param {string} path - absolute path
 * @param {object[]} picks - from hunterState
 * @param {Map<string, object>} gained - what's gained, by path
 * @param {object} root - the hunter's playbook
 * @returns {boolean}
 */
const hasPath = (path, picks, gained, root) => {
    const at = path.lastIndexOf('.');
    const [parent, id] = [path.slice(0, at), path.slice(at + 1)];
    return gained.has(path)
        || picks.some((p) => p.path === path
            || (p.literal && p.container === parent && slug(p.text) === id))
        || ['pre_moves', 'post_moves'].some((area) => (root[area] ?? [])
            .some((node) => pathOf(node, root) === path));
};

/**
 * Whether a `requires` is met.
 * @param {object} [requires] - { level, improvements, has_any }; none: always met
 * @param {object} hunter
 * @param {number} hunter.level - level ups completed
 * @param {number} hunter.improvements - improvements taken
 * @param {(ref: string) => boolean} hunter.has - whether the hunter has what a reference names
 * @returns {boolean}
 */
const meets = (requires, { level, improvements, has }) => !requires || (
    (requires.level === undefined || level >= requires.level)
    && (requires.improvements === undefined || improvements >= requires.improvements)
    && (requires.has_any === undefined || requires.has_any.some(has)));

/**
 * Rules as shown: those whose `requires` isn't met left out, and those adding to an earlier
 * one's count (same `from` and verb) put with it, as its `extra`.
 * @param {{ rule: object, set: object }[]} entries - one holder's rules, with the hunter's
 *     choice set for each
 * @param {object} state - from hunterState
 * @returns {object[]} the entries left, each with `extra`: { rule, set, met }[]
 */
const shownRules = (entries, state) => {
    const shown = [];
    for (const entry of entries) {
        const { rule, set } = entry;
        const met = !state.unmet.has(toRaw(set));
        const first = rule.requires && shown.find((other) => other.rule.from === rule.from
            && verbOf(other.rule) === verbOf(rule));
        if (first) {
            first.extra.push({ rule, set, met });
        } else if (met) {
            shown.push({ ...entry, extra: [] });
        }
    }
    return shown;
};

const advancesBasicMoves = (holder) => (holder?.effects ?? [])
    .some((e) => e.advance_basic_move);

// Replay every source of choices, in order: getting_started, each improvement in the
// order taken, then the choices that belong to items the hunter has gained.
const hunterState = (h) => {
    const root = h.playbook;
    // `self`, `rule`: the object whose nth choose rule picked it
    const picks = []; // { path, node, text, container, source, set, self, rule, advance }
    const crosses = []; // { path, container, source, set }
    // an option attached to one of your picks (an extra on a base): { path, by, node, source, set }
    const attached = [];
    const gained = new Map(); // path -> { node, source, record }
    const effects = []; // { effect, source }
    const unmet = new Set(); // choice sets of rules whose `requires` isn't met

    const replaced = replacementsOf(h);
    const place = (node, source, record) => {
        const path = pathOf(node, root);
        if (path && !gained.has(path)) {
            gained.set(path, { node, source, record: typeof record === 'object' ? record : null });
        }
    };
    // an item a boon replaces: what replaces it instead (nothing, until that's chosen)
    const gain = (node, source, record) => {
        const swap = replaced.get(pathOf(node, root));
        if (!swap) {
            place(node, source, record);
            return;
        }
        for (const replacement of swap.with) {
            place(replacement.node, swap.source, replacement.record);
        }
    };

    /**
     * An option that's the hunter's: a pick, what it gains, its effects, and its own choices.
     * @param {{ path: string, node: object }} option
     * @param {object} by - how: { container, source, set, self, rule, advance }
     * @param {string|object} choice - the hunter's record of it
     * @param {object} base - the playbook its references are relative to
     * @returns {void}
     */
    const take = ({ path, node }, by, choice, base) => {
        const { source, advance } = by;
        picks.push({ path, node, ...by });
        // marking a basic move advanced doesn't gain it
        if (PLACEABLE.has(node.type) && !advance) {
            gain(node, source, choice);
        }
        for (const effect of node.effects ?? []) {
            effects.push({ effect, source });
        }
        // an option's own choice (Pure Drive's emotion); placeable items get theirs once
        // gained, below
        if (node.choose && !PLACEABLE.has(node.type)) {
            process({ holder: { choose: node.choose }, record: choice, self: node, source, base });
        }
    };

    // `holder`: the playbook object with grant/choose/effects; `record`: the hunter's side;
    // `base`: the playbook its references are relative to (another's, for a replacement)
    const process = ({ holder, record, self, source, base = root }) => {
        for (const ref of asList(holder.grant)) {
            const node = resolve(ref, base, self);
            if (PLACEABLE.has(node?.type)) {
                gain(node, source, grantRecord(record, ref));
            } else if (isContainer(node)) {
                // granting a list grants everything in it (e.g. @basic_moves)
                for (const entry of optionsOf(ref, base, self)) {
                    if (PLACEABLE.has(entry.node?.type)) {
                        gain(entry.node, source);
                    }
                }
            } else if (node) {
                // one option of a feature (the Expert's mystical library): as if picked
                const path = pathOf(node, root);
                const container = path.slice(0, path.lastIndexOf('.'));
                const how = { container, source, set: null, self: toRaw(self) };
                take({ path, node }, how, grantRecord(record, ref), base);
            }
        }
        const advance = advancesBasicMoves(holder);
        rulesOf(holder).forEach((rule, i) => {
            const set = choiceSet(record, holder, i);
            if (!set) {
                return;
            }
            // (by what's been gone through so far)
            const met = meets(rule.requires, {
                level: h.level,
                improvements: takenImprovements(h).length,
                has: (ref) => hasPath(refPath(ref, base, self), picks, gained, root),
            });
            if (!met) {
                unmet.add(toRaw(set));
                return;
            }
            const verb = verbOf(rule);
            const by = { source, set: toRaw(set), self: toRaw(self), rule: i };
            const container = rule.from.startsWith('@*.')
                ? rule.from
                : refPath(rule.from, base, self);
            // stored choices are matched to options by how they're written
            const options = new Map(optionsOf(rule.from, base, self)
                .map((entry) => [entry.written, entry]));
            // One stored choice, by verb. A replacement ({ ref, with }) removes the old choice
            // and picks the new one; without `with` yet, it only removes.
            const apply = (choice, how) => {
                // a write-in still being written
                if (isText(choice) && !choice.text) {
                    return;
                }
                if (how === 'replace') {
                    apply(replacedOf(choice), 'remove');
                    if (choice?.with) {
                        apply(choice.with, 'pick');
                    }
                    return;
                }
                const entry = isText(choice) ? null : options.get(refOf(choice));
                const text = isText(choice) ? choice.text : entry?.literal && entry.text;
                if (text && how === 'remove') {
                    // free text, or a plain-string option (the Professional's red tape)
                    const at = picks.findIndex((p) => !p.path && p.text === text
                        && p.container === container);
                    if (at >= 0) {
                        picks.splice(at, 1);
                    }
                    return;
                }
                if (isText(choice) || (entry?.literal && how === 'pick')) {
                    picks.push({
                        text, literal: !isText(choice), container, ...by,
                    });
                    return;
                }
                if (!entry?.node) {
                    return;
                }
                const { path } = entry;
                if (how === 'cross') {
                    crosses.push({ path, container, source, set: toRaw(set) });
                } else if (how === 'attach') {
                    attached.push({
                        path, by: pathOf(self, root), node: self, source, set: toRaw(set),
                    });
                } else if (how === 'remove') {
                    const at = picks.findIndex((p) => p.path === path);
                    if (at >= 0) {
                        picks.splice(at, 1);
                    }
                    gained.delete(path);
                } else {
                    take(entry, { container, ...by, advance }, choice, base);
                }
            };
            for (const choice of set.chosen) {
                apply(choice, verb);
            }
        });
        for (const effect of holder.effects ?? []) {
            effects.push({ effect, source });
        }
    };

    // every hunter has the basic moves
    for (const node of basicMoves.options) {
        gain(node, 'basic_moves');
    }
    for (const step of stepsOf(root)) {
        const swap = replaced.get(pathOf(step, root));
        if (!swap) {
            const record = h.getting_started?.[step.id];
            process({ holder: step, record, self: step, source: 'getting_started' });
            continue;
        }
        // a step a boon replaces: what replaces it, in its place
        for (const { node, record, base } of swap.with) {
            process({ holder: node, record, self: node, source: swap.source, base });
        }
    }
    // boons: after getting started, before improvements
    for (const taken of h.boons ?? []) {
        const boon = boonOf(root, taken);
        if (boon) {
            process({ holder: boon, record: taken, self: boon, source: refOf(taken) ?? 'boon' });
        }
    }
    const { disabled } = improvementBudget(h);
    for (const taken of h.improvements) {
        const found = improvementOf(root, taken);
        // improvements beyond the hunter's level keep their choices but do nothing
        if (found && !disabled.has(toRaw(taken))) {
            const improvement = found.improvement;
            const source = refOf(taken);
            process({ holder: improvement, record: taken, self: improvement, source });
        }
    }
    // Choices belonging to a gained item (Practitioner, Tools and Techniques, ...).
    // Gaining more items while doing this adds them to the end of the queue.
    const done = new Set();
    for (let more = true; more;) {
        more = false;
        for (const [path, { node, record }] of [...gained]) {
            if (!done.has(path) && node.choose) {
                done.add(path);
                more = true;
                const holder = { choose: node.choose };
                const base = lookup(path.split('.')[0], root);
                process({ holder, record, self: node, source: path, base });
            }
        }
    }

    const all = [...gained.entries()]
        .map(([path, { node, source, record }]) => ({ path, node, source, record }));
    const ofType = (type) => all.filter((item) => item.node.type === type);

    // Your own playbook's features are always on your sheet; others' only when gained.
    const ownFeatures = ['pre_moves', 'post_moves'].flatMap((area) => (root[area] ?? [])
        .map((node) => ({ path: pathOf(node, root), node, area, source: 'playbook' })));
    const foreignFeatures = ofType('feature')
        .filter((item) => !ownFeatures.some((own) => own.path === item.path))
        .map((item) => ({ ...item, area: areaOf(item.path) }));

    const ratings = Object.fromEntries(RATINGS.map((r) => [r, h.ratings_base?.[r] ?? 0]));
    for (const { effect } of effects) {
        if (effect.rating && effect.add) {
            ratings[effect.rating] += effect.add;
        }
    }
    const harm_max = effects.reduce((max, { effect }) => max + (effect.harm_max ?? 0), h.harm_max);

    const advanced = new Set(picks.filter((p) => p.advance && p.node?.type === 'basic_move')
        .map((p) => p.path));

    return {
        picks,
        crosses,
        attached,
        unmet,
        effects,
        ratings,
        harm_max, // boxes on the harm track
        advanced,
        gained: all,
        moves: ofType('move'),
        basicMoves: ofType('basic_move'),
        gear: ofType('gear'),
        features: [...ownFeatures, ...foreignFeatures],
    };
};

// The area a feature lives in, in its home playbook.
const areaOf = (path) => {
    const node = lookup(path);
    const home = lookup(path.split('.')[0]);
    return ['pre_moves', 'post_moves'].find((area) => home?.[area]?.includes(node)) ?? 'post_moves';
};

// Picks (including free text) inside a container: Combat Magic's bases and effects,
// Practitioner's effects, Arcane Reputation's organizations, the Monstrous breed's sub-lists...
// Text picked inside a picked option (Pure Drive's emotion) belongs to that option instead.
const picksUnder = (state, path) => state.picks.filter((p) => {
    if (p.path) {
        return p.path.startsWith(`${path}.`) || p.container === path;
    }
    return p.container === path || (p.container.startsWith(`${path}.`)
        && !state.picks.some((other) => other.path === p.container));
});

/**
 * What fills the blanks ($___) in an object's text: what was picked for each of its choose
 * rules, in order.
 * @param {object} state - from hunterState
 * @param {object} node - the object
 * @returns {string[]} a text per rule: empty if nothing was picked; none if they can't be read
 */
const blanksFor = (state, node) => {
    try {
        return rulesOf(node).map((rule, i) => state.picks
            .filter((p) => p.self === toRaw(node) && p.rule === i)
            .map(labelOf)
            .join(', '));
    } catch (error) {
        console.error(error);
        return [];
    }
};

/**
 * The picks that don't fill a blank in an object's text, to show beside it.
 * @param {object[]} picks - from hunterState
 * @param {object} node - the object
 * @param {string|string[]} text - its text, as shown
 * @returns {object[]}
 */
const picksNotInText = (picks, node, text) => {
    const blanks = countBlanks(text);
    return picks.filter((p) => p.self !== toRaw(node) || p.rule >= blanks);
};

// What's attached to a pick, as { path, node }: the extras on a base
const attachedTo = (state, path) => state.attached.filter((a) => a.path === path)
    .map((a) => ({ path: a.by, node: a.node }));

const crossedUnder = (state, path) => new Set(state.crosses
    .filter((c) => c.path.startsWith(`${path}.`))
    .map((c) => c.path));

// Improvements taken (not counting one being picked right now).
const takenImprovements = (h) => h.improvements.filter((taken) => !taken?.pending);

// What an improvement costs, in improvements (mythic: more than one).
const costOf = (playbook, id) => {
    const found = findImprovement(playbook, id);
    return found?.improvement.cost ?? found?.list.cost ?? 1;
};

// (one that a boon added costs nothing once the boon is gone)
const costOfTaken = (playbook, taken) => {
    const found = improvementOf(playbook, taken);
    return found ? taken?.cost ?? costOf(playbook, found.improvement.id) : 0;
};

// Each level up earns one improvement (DESIGN.md: level is separate from improvements).
// Leveling down leaves improvements the level no longer pays for: the most recently taken
// are disabled (choices kept, no effect) until the hunter levels back up.
const improvementBudget = (h, level = h.level) => {
    let spent = 0;
    const disabled = new Set();
    for (const taken of takenImprovements(h)) {
        const cost = costOfTaken(h.playbook, taken);
        if (disabled.size || spent + cost > level) {
            disabled.add(toRaw(taken));
        } else {
            spent += cost;
        }
    }
    return { unspent: disabled.size ? 0 : level - spent, disabled };
};

/**
 * How many more improvements would be disabled if the hunter were at another level.
 * @param {object} h The hunter
 * @param {number} level The other level
 * @returns {number} Improvements newly disabled (0 for a higher level)
 */
const newlyDisabledAt = (h, level) => Math.max(0,
    improvementBudget(h, level).disabled.size - improvementBudget(h).disabled.size);

/**
 * The level each improvement was taken at: one level up each, or as many as it costs (mythic),
 * in the order taken.
 * @param {object} h The hunter
 * @returns {number[]} By index in h.improvements
 */
const improvementLevels = (h) => {
    let level = 0;
    return h.improvements.map((taken) => (level += costOfTaken(h.playbook, taken)));
};

const unspentImprovements = (h) => improvementBudget(h).unspent;
const isDisabled = (h, taken) => improvementBudget(h).disabled.has(toRaw(taken));

// Would this effect push a rating past its max? ("Get +1 Weird, max +3")
const overMax = (effect, state) => effect.rating !== undefined && effect.max !== undefined
    && state.ratings[effect.rating] + (effect.add ?? 0) > effect.max;

// The improvement lists, each with whether it's unlocked yet.
// `levelsBefore`: level ups completed before the one this improvement is for.
const improvementLists = (h, levelsBefore, state) => improvementListsOf(h.playbook)
    .map((list) => {
        const gained = new Map(state.gained.map((item) => [item.path, item]));
        const unlocked = meets(list.requires, {
            level: levelsBefore,
            improvements: takenImprovements(h).length,
            has: (ref) => hasPath(refPath(ref, h.playbook, list), state.picks, gained, h.playbook),
        });
        return { key: list.id, list, unlocked };
    });

// Why an improvement can't be taken right now, or null if it can.
// `points`: improvements available to spend.
const improvementBlocked = (h, improvement, state, points) => {
    // by id: the hunter's playbook copy may be reactive, so the objects can differ.
    // Mythic improvements can be taken again.
    const repeatable = findImprovement(h.playbook, improvement.id)?.list.id === 'mythic';
    if (!repeatable && takenImprovements(h).some((taken) => improvementOf(h.playbook, taken)
        ?.improvement.id === improvement.id)) {
        return 'already taken';
    }
    const cost = costOf(h.playbook, improvement.id);
    if (cost > points) {
        return `costs ${cost} improvements; you have ${points}`;
    }
    if ((improvement.effects ?? []).some((effect) => overMax(effect, state))) {
        return 'rating already at max';
    }
    // "Gain another option for your haven": only with a haven (had, or granted along with it)
    const granted = asList(improvement.grant)
        .map((ref) => refPath(ref, h.playbook, improvement));
    for (const rule of rulesOf(improvement)) {
        const from = resolve(rule.from, h.playbook, improvement);
        const path = pathOf(from, h.playbook);
        if (from?.type === 'feature' && !granted.includes(path)
            && !state.features.some((feature) => feature.path === path)) {
            return `no ${from.name} yet`;
        }
        const options = optionsOf(rule.from, h.playbook, improvement)
            .filter((entry) => entry.textbox || !(entry.node?.effects ?? [])
                .some((effect) => overMax(effect, state)));
        if (!options.length) {
            return rule.from.startsWith('@*.')
                ? 'no other playbooks yet'
                : 'nothing left to choose';
        }
    }
    return null;
};

// One-off effects, applied once when the improvement is taken ("Erase one used Luck mark").
// Ongoing effects (ratings) are computed in hunterState instead.
const applyOneOffEffects = (h, improvement) => {
    for (const effect of improvement.effects ?? []) {
        if (effect.luck) {
            h.luck_used = Math.min(h.luck_max, Math.max(0, h.luck_used + effect.luck));
        }
    }
};

// Basic moves by the rating they roll, for the ratings table.
const basicMovesByRating = (rating) => basicMoves.options.filter((move) => move.rating === rating);

export {
    RATINGS, improvementListsOf,
    verbOf, countOf, findImprovement, improvementOf, improvementRef, refOf, isText, isChoiceOf,
    choiceSet, grantRecord, grantsOf, pickRecord, toggleChoice, toggleReplaced, setReplacement,
    addTextChoice, removeChoice, leadsToOption, makeRoom, fillFirst,
    boonOf, takenBoons, kindOf, candidatesOf, makeReplacementRecord, makeUsermodRecords,
    usermodsFor, usermodLabels, replacementsOf, replacementLabels, labelOf, headingOf,
    gettingStartedRules, chosenFor, chosenForRule, shownRules,
    advancesBasicMoves,
    hunterState, picksUnder, blanksFor, picksNotInText, crossedUnder, attachedTo,
    basicMovesByRating,
    takenImprovements, costOf, improvementBudget, improvementLevels, newlyDisabledAt,
    unspentImprovements, isDisabled,
    overMax, improvementLists, improvementBlocked,
    applyOneOffEffects,
};
