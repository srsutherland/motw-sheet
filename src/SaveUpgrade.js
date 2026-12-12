// Brings a hunter saved in an older format up to the current one (Hunter.js: SCHEMA_VERSION),
// one step per breaking change: each step takes a save from one format version to the next.
// A save in a version no step starts from is left as it is (and loads as "old format").
import { files } from '@/Playbooks';
import { slug } from '@/PlaybookData';

/**
 * Calls `visit` on every object in a tree, parents before children.
 * @param {*} node
 * @param {(object) => void} visit
 */
const eachObject = (node, visit) => {
    if (Array.isArray(node)) {
        node.forEach((child) => eachObject(child, visit));
    } else if (node && typeof node === 'object') {
        visit(node);
        Object.values(node).forEach((child) => eachObject(child, visit));
    }
};

/**
 * The hunter's own playbook copy, if it carries one (not a reference to the file).
 * @param {object} save
 * @returns {object | null}
 */
const playbookCopy = (save) => (typeof save.playbook === 'object' ? save.playbook : null);

// ---------------------------------------------------------------------------------------------
// DEPRECATED: the steps from 2026 formats. To be removed in 2027; saves still in those formats
// will then load as "old format".
// ---------------------------------------------------------------------------------------------

const VERBS = ['pick', 'cross', 'remove', 'attach'];

/**
 * 0.1.2026.10.16 -> 0.1.2026.11.24: choose rules name their verb and count
 * ({ "pick": 2 } -> { "verb": "pick", "count": 2 }).
 * @deprecated To be removed in 2027.
 * @param {object} save changed in place
 */
const chooseVerbAndCount = (save) => {
    const playbook = playbookCopy(save);
    if (!playbook) {
        return;
    }
    const convert = (rule) => {
        const verb = VERBS.find((v) => v in rule);
        if (!verb) {
            return rule;
        }
        const { from, [verb]: count, ...rest } = rule;
        return { ...(from ? { from } : {}), verb, count, ...rest };
    };
    eachObject(playbook, (node) => {
        if (node.choose) {
            node.choose = Array.isArray(node.choose)
                ? node.choose.map(convert)
                : convert(node.choose);
        }
    });
    playbook.schema_version = '0.1.2026.11.24';
};

// The old improvement list keys: the list's id and name now
const IMPROVEMENT_LISTS = {
    improvements: { id: 'basic', name: 'Improvements' },
    improvements_advanced: { id: 'advanced', name: 'Advanced Improvements' },
    improvements_mythic: { id: 'mythic', name: 'Mythic Improvements' },
};
// An old improvement reference: "@improvements.weird", "@improvements_advanced.any_rating"
const re_oldImprovementRef = /^@(improvements(?:_advanced|_mythic)?)\./;

/**
 * A playbook's look, as a container of traits:
 * { heading, clothes: { format, options } } -> { id, heading, options: [{ id, format, options }] }
 * @deprecated To be removed in 2027.
 * @param {object} look
 * @returns {object}
 */
const lookAsTraits = ({ heading, ...traits }) => ({
    id: 'look',
    ...(heading ? { heading } : {}),
    options: Object.entries(traits).map(([id, trait]) => ({ id, ...trait })),
});

/**
 * A playbook with its improvement lists under one container (`leveling_up`'s text as its
 * description), in place of `leveling_up` and the three lists, keeping the key order.
 * @deprecated To be removed in 2027.
 * @param {object} playbook
 * @returns {object}
 */
const improvementsAsContainer = (playbook) => {
    const lists = Object.entries(IMPROVEMENT_LISTS).filter(([key]) => playbook[key])
        .map(([key, { id, name }]) => {
            const { id: _, ...list } = playbook[key]; // eslint-disable-line no-unused-vars
            return { id, name, ...list };
        });
    const description = playbook.leveling_up?.description;
    const container = { id: 'improvements', ...(description ? { description } : {}), options: lists };
    const upgraded = {};
    for (const [key, value] of Object.entries(playbook)) {
        if (key === 'leveling_up' || key in IMPROVEMENT_LISTS) {
            upgraded.improvements ??= container;
        } else {
            upgraded[key] = value;
        }
    }
    return upgraded;
};

/**
 * A playbook's effects with `advance_basic` renamed `advance_basic_move`.
 * @deprecated To be removed in 2027.
 * @param {object} playbook changed in place
 */
const renameAdvanceBasic = (playbook) => eachObject(playbook, (node) => {
    if ('advance_basic' in node) {
        node.advance_basic_move = node.advance_basic;
        delete node.advance_basic;
    }
});

/**
 * 0.1.2026.11.24 -> 0.1.2026.11.25: look and the improvement lists are containers
 * (references to improvements gain the list: "@improvements.basic.weird"), and
 * `advance_basic` is `advance_basic_move`.
 * @deprecated To be removed in 2027.
 * @param {object} save changed in place
 */
const containersForLookAndImprovements = (save) => {
    const rename = (ref) => ref.replace(re_oldImprovementRef,
        (match, key) => `@improvements.${IMPROVEMENT_LISTS[key].id}.`);
    save.improvements = save.improvements.map((taken) => (typeof taken === 'string'
        ? rename(taken)
        : { ...taken, ref: rename(taken.ref) }));
    const playbook = playbookCopy(save);
    if (!playbook) {
        return;
    }
    playbook.look = lookAsTraits(playbook.look);
    renameAdvanceBasic(playbook);
    save.playbook = { ...improvementsAsContainer(playbook), schema_version: '0.1.2026.11.25' };
};

// One or a list of them (as in Hunter.js, which imports this file)
const asList = (value) => (value === undefined ? [] : [].concat(value));
const fromOf = (rule) => rule.from ?? '@this';

/**
 * A playbook's getting_started as it was before steps: every grant, then every rule, in step
 * order.
 * @deprecated To be removed in 2027.
 * @param {object[]} steps
 * @returns {{ grant: string[], choose: object[] }}
 */
const flattenSteps = (steps) => ({
    grant: steps.flatMap((step) => asList(step.grant)),
    choose: steps.flatMap((step) => asList(step.choose)),
});

/**
 * An old getting_started's grants and rules, grouped into steps the way `layout` (the library
 * playbook's steps) groups them: a rule goes with the step that has a rule from the same list,
 * a grant with the step that has the same grant; anything else gets a step of its own.
 * @deprecated To be removed in 2027.
 * @param {object} old - { grant, choose }
 * @param {object[]} layout - steps
 * @returns {{ id: string, grant: string[], rules: number[] }[]} rules as indexes into old's
 */
const groupIntoSteps = (old, layout) => {
    const groups = layout.map((step) => ({ id: step.id, grant: [], rules: [] }));
    const own = (id) => {
        let group = groups.find((g) => g.id === id);
        if (!group) {
            group = { id, grant: [], rules: [] };
            groups.push(group);
        }
        return group;
    };
    for (const ref of asList(old.grant)) {
        const at = layout.findIndex((step) => asList(step.grant).includes(ref));
        (at >= 0 ? groups[at] : own('granted')).grant.push(ref);
    }
    asList(old.choose).forEach((rule, i) => {
        const at = layout.findIndex((step) => asList(step.choose)
            .some((other) => fromOf(other) === fromOf(rule)));
        (at >= 0 ? groups[at] : own(slug(fromOf(rule)))).rules.push(i);
    });
    return groups.filter((group) => group.grant.length || group.rules.length);
};

/**
 * The old record's choices for rule i (as in HunterState.js: choiceSet).
 * @deprecated To be removed in 2027.
 * @param {object} record - { chosen } or { choose: [{ from, chosen }] }
 * @param {object[]} rules - the old rules
 * @param {number} i
 * @returns {*[]} the choices
 */
const oldChosen = (record, rules, i) => {
    if (rules.length === 1) {
        return record?.chosen ?? [];
    }
    const from = fromOf(rules[i]);
    const nth = rules.slice(0, i).filter((rule) => fromOf(rule) === from).length;
    return (record?.choose ?? []).filter((set) => set.from === from)[nth]?.chosen ?? [];
};

/**
 * 0.1.2026.11.25 -> 0.1.2026.12.11: getting_started is in steps (the hunter's record is keyed
 * by step id), grouped as the library playbook groups them.
 * @deprecated To be removed in 2027.
 * @param {object} save changed in place
 */
const gettingStartedSteps = (save) => {
    const copy = playbookCopy(save);
    const id = copy ? copy.id : save.playbook.slice(1);
    const layout = files.get(id)?.getting_started?.steps ?? [];
    const old = copy ? copy.getting_started ?? {} : flattenSteps(layout);
    const rules = asList(old.choose);
    const groups = groupIntoSteps(old, layout);
    const record = save.getting_started;
    const stepRecord = (group) => ({
        ...(group.grant.length && {
            grant: (record?.grant ?? []).filter((g) => group.grant.includes(g?.ref ?? g)),
        }),
        ...(group.rules.length === 1 && { chosen: oldChosen(record, rules, group.rules[0]) }),
        ...(group.rules.length > 1 && {
            choose: group.rules.map((i) => ({
                from: fromOf(rules[i]),
                chosen: oldChosen(record, rules, i),
            })),
        }),
    });
    save.getting_started = Object.fromEntries(groups.map((group) => [group.id, stepRecord(group)]));
    if (!copy) {
        return;
    }
    const step = (group) => {
        const choose = group.rules.map((i) => rules[i]);
        return {
            id: group.id,
            ...(group.grant.length && { grant: group.grant }),
            ...(choose.length && { choose: choose.length === 1 ? choose[0] : choose }),
        };
    };
    copy.getting_started = {
        id: 'getting_started',
        ...(old.description !== undefined && { description: old.description }),
        steps: groups.map(step),
    };
    copy.schema_version = '0.1.2026.12.11';
};

// ---------------------------------------------------------------------------------------------
// end of DEPRECATED
// ---------------------------------------------------------------------------------------------

// In order: each step's `from` is the previous step's `to`
const STEPS = [
    { from: '0.1.2026.10.16', to: '0.1.2026.11.24', upgrade: chooseVerbAndCount },
    { from: '0.1.2026.11.24', to: '0.1.2026.11.25', upgrade: containersForLookAndImprovements },
    { from: '0.1.2026.11.25', to: '0.1.2026.12.11', upgrade: gettingStartedSteps },
];

/**
 * A saved hunter brought up to the current format, as far as the steps go.
 * @param {object} data a saved hunter, as parsed (not changed)
 * @returns {object} a copy, upgraded; data itself if no step applies
 */
const upgradeSave = (data) => {
    if (!STEPS.some((step) => step.from === data?.schema_version)) {
        return data;
    }
    const save = structuredClone(data);
    for (const step of STEPS) {
        if (save.schema_version === step.from) {
            step.upgrade(save);
            save.schema_version = step.to;
        }
    }
    return save;
};

export { STEPS, upgradeSave };
