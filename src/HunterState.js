import { toRaw } from 'vue';
import { asList, makeRecord, rulesOf } from '@/Hunter';
import { basicMoves, files } from '@/Playbooks';
import {
    TEXTBOX, PLACEABLE, isContainer, listsOf, lookup, optionsOf, pathOf, refPath, resolve,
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

// Stored references: a string ("@third_eye"), or a record with something attached:
// { ref, chosen }, { ref, cost }, or free text { ref: "@textbox", text }.
const refOf = (stored) => (typeof stored === 'string' ? stored : stored?.ref);
const isText = (stored) => stored?.ref === TEXTBOX;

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

// A boon's definition: its own (`custom`), or the one it refers to
// ("@the_professional.boons.hired_by_the_agency", "@homebrew.other_starting_gear").
const boonOf = (playbook, taken) => taken?.custom ?? resolve(refOf(taken), playbook);

// Boons taken (not counting one being picked right now).
const takenBoons = (h) => (h.boons ?? []).filter((taken) => !taken?.pending);

// One holder per list (so the edit page sees the same object each time): path -> holder
const listHolders = new Map();

/**
 * A list as a whole replacement (`replace` with a `target`): the getting_started grants and
 * rules of its playbook that are for that list, written absolute.
 * @param {string} path - the list, e.g. "the_divine.starting_gear"
 * @returns {{ grant: string[], choose: object[] }} a holder, like an improvement
 */
const listRules = (path) => {
    if (!listHolders.has(path)) {
        const home = files.get(path.split('.')[0]);
        const gs = home?.getting_started ?? {};
        const isFor = (ref) => {
            const at = refPath(ref, home, gs);
            return at === path || at.startsWith(`${path}.`);
        };
        const absolute = (ref) => `@${refPath(ref, home, gs)}`;
        listHolders.set(path, {
            grant: asList(gs.grant).filter(isFor).map(absolute),
            choose: rulesOf(gs).filter((rule) => isFor(rule.from)).map((rule) => ({
                ...rule,
                from: absolute(rule.from),
                ...(rule.limits && {
                    limits: Object.fromEntries(Object.entries(rule.limits)
                        .map(([ref, limit]) => [absolute(ref), limit])),
                }),
            })),
        });
    }
    return listHolders.get(path);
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

// The record a picked option is stored as, inside a choice set (for its own choices).
const pickRecord = (set, written) => set?.chosen.find((c) => typeof c === 'object'
    && c.ref === written) ?? null;

// Pick or unpick an option (an entry from optionsOf). Options with their own choices are
// stored as { ref, chosen }.
const toggleChoice = (set, entry) => {
    const at = set.chosen.findIndex((choice) => refOf(choice) === entry.written);
    if (at >= 0) {
        set.chosen.splice(at, 1);
    } else {
        set.chosen.push(makeRecord(entry.written, entry.node));
    }
};

// `replace`: choose (or unchoose) a pick to replace; stored as written until its replacement is
// set.
const toggleReplaced = (set, written) => {
    const at = set.chosen.findIndex((choice) => refOf(choice) === written);
    if (at >= 0) {
        set.chosen.splice(at, 1);
    } else {
        set.chosen.push(written);
    }
};

// `replace`: set what a chosen pick is replaced with ({ ref, with }); null clears it.
const setReplacement = (set, written, replacement) => {
    const at = set.chosen.findIndex((choice) => refOf(choice) === written);
    set.chosen.splice(at, 1, replacement ? { ref: written, with: replacement } : written);
};

// Make `choice` a set's only choice (null clears it): a `replace` with a `target`
const setOnlyChoice = (set, choice) => {
    set.chosen.splice(0, set.chosen.length, ...(choice ? [choice] : []));
};

// Set the nth free-text choice in a set ("" removes it).
const setTextChoice = (set, n, text) => {
    const existing = set.chosen.filter(isText)[n];
    text = text.trim();
    if (existing && text) {
        existing.text = text;
    } else if (existing) {
        set.chosen.splice(set.chosen.indexOf(existing), 1);
    } else if (text) {
        set.chosen.push({ ref: TEXTBOX, text });
    }
};

// The getting_started rules, each with the hunter's choice set and the absolute path of
// the container it picks from.
const gettingStartedRules = (h) => {
    const gs = h.playbook.getting_started;
    return rulesOf(gs).map((rule, index) => ({
        rule,
        index,
        set: choiceSet(h.getting_started, gs, index),
        container: refPath(rule.from, h.playbook, gs),
    }));
};

// What was chosen for a holder's rules, resolved: [{ node, path, written } | { text }]
// A replacement resolves to { text: "old → new" }.
// A replacing list resolves to { text: "The Divine (Flaming sword)" }.
const chosenFor = (playbook, holder, record) => rulesOf(holder).flatMap((rule, i) => {
    const label = (entry) => entry?.text ?? entry?.node?.name ?? entry?.node?.description ?? '?';
    if (rule.target) {
        const lists = new Map(listsOf(rule.from, playbook, holder)
            .map((list) => [list.written, list]));
        return (choiceSet(record, holder, i)?.chosen ?? []).map((choice) => {
            const list = lists.get(refOf(choice));
            const picks = list ? chosenFor(playbook, listRules(list.path), choice).map(label) : [];
            const name = list?.name ?? refOf(choice);
            return { text: picks.length ? `${name} (${picks.join(', ')})` : name };
        });
    }
    const options = new Map(optionsOf(rule.from, playbook, holder)
        .map((entry) => [entry.written, entry]));
    const resolved = (choice) => (isText(choice)
        ? { text: choice.text }
        : options.get(refOf(choice)));
    return (choiceSet(record, holder, i)?.chosen ?? [])
        .map((choice) => (verbOf(rule) === 'replace'
            ? { text: `${label(resolved(replacedOf(choice)))} → ${label(resolved(choice.with))}` }
            : resolved(choice)))
        .filter(Boolean);
});

const advancesBasicMoves = (holder) => (holder?.effects ?? [])
    .some((e) => e.advance_basic_move);

// Replay every source of choices, in order: getting_started, each improvement in the
// order taken, then the choices that belong to items the hunter has gained.
const hunterState = (h) => {
    const root = h.playbook;
    const picks = []; // { path, node, text, container, source, set, advance }
    const crosses = []; // { path, container, source, set }
    // an option attached to one of your picks (an extra on a base): { path, by, node, source, set }
    const attached = [];
    const gained = new Map(); // path -> { node, source, record }
    const effects = []; // { effect, source }
    const replaced = []; // a list replaced whole: { target, list, source } (absolute paths)

    const gain = (node, source, record) => {
        const path = pathOf(node, root);
        if (path && !gained.has(path)) {
            gained.set(path, { node, source, record: typeof record === 'object' ? record : null });
        }
    };

    // `holder`: the playbook object with grant/choose/effects; `record`: the hunter's side
    const process = ({ holder, record, self, source }) => {
        for (const ref of asList(holder.grant)) {
            const node = resolve(ref, root, self);
            if (PLACEABLE.has(node?.type)) {
                gain(node, source, grantRecord(record, ref));
            } else if (isContainer(node)) {
                // granting a list grants everything in it (e.g. @basic_moves)
                for (const entry of optionsOf(ref, root, self)) {
                    if (PLACEABLE.has(entry.node?.type)) {
                        gain(entry.node, source);
                    }
                }
            }
        }
        const advance = advancesBasicMoves(holder);
        rulesOf(holder).forEach((rule, i) => {
            const set = choiceSet(record, holder, i);
            if (!set) {
                return;
            }
            const verb = verbOf(rule);
            if (rule.target) {
                for (const choice of set.chosen) {
                    replaceList(rule, choice, self, source);
                }
                return;
            }
            const container = rule.from.startsWith('@*.')
                ? rule.from
                : refPath(rule.from, root, self);
            // stored choices are matched to options by how they're written
            const options = new Map(optionsOf(rule.from, root, self)
                .map((entry) => [entry.written, entry]));
            // One stored choice, by verb. A replacement ({ ref, with }) removes the old choice
            // and picks the new one; without `with` yet, it only removes.
            const apply = (choice, how) => {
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
                        text, literal: !isText(choice), container, source, set: toRaw(set),
                    });
                    return;
                }
                if (!entry?.node) {
                    return;
                }
                const { path, node } = entry;
                if (how === 'cross') {
                    crosses.push({ path, container, source, set: toRaw(set) });
                } else if (how === 'attach') {
                    const by = pathOf(self, root);
                    attached.push({ path, by, node: self, source, set: toRaw(set) });
                } else if (how === 'remove') {
                    const at = picks.findIndex((p) => p.path === path);
                    if (at >= 0) {
                        picks.splice(at, 1);
                    }
                    gained.delete(path);
                } else {
                    picks.push({ path, node, container, source, set: toRaw(set), advance });
                    // marking a basic move advanced doesn't gain it
                    if (PLACEABLE.has(node.type) && !advance) {
                        gain(node, source, choice);
                    }
                    for (const effect of node.effects ?? []) {
                        effects.push({ effect, source });
                    }
                    // an option's own choice (Pure Drive's emotion); placeable items get theirs
                    // once gained, below
                    if (node.choose && !PLACEABLE.has(node.type)) {
                        const own = { choose: node.choose };
                        process({ holder: own, record: choice, self: node, source });
                    }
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

    // `replace` with a `target`: the target list goes, with everything picked or gained from
    // it, and the chosen list comes in with its playbook's getting_started rules for it.
    const replaceList = (rule, choice, self, source) => {
        const target = refPath(rule.target, root, self);
        const list = listsOf(rule.from, root, self).find((l) => l.written === refOf(choice));
        if (!list) {
            return;
        }
        const under = (path) => path === target || path?.startsWith(`${target}.`);
        for (let i = picks.length - 1; i >= 0; i--) {
            if (under(picks[i].path) || under(picks[i].container)) {
                picks.splice(i, 1);
            }
        }
        for (const path of [...gained.keys()]) {
            if (under(path)) {
                gained.delete(path);
            }
        }
        replaced.push({ target, list: list.path, source });
        const holder = listRules(list.path);
        process({ holder, record: choice, self: holder, source });
    };

    // every hunter has the basic moves
    for (const node of basicMoves.options) {
        gain(node, 'basic_moves');
    }
    process({
        holder: root.getting_started ?? {},
        record: h.getting_started,
        self: root.getting_started,
        source: 'getting_started',
    });
    // boons: after getting started (so a replaced list is the starting one), before improvements
    for (const taken of h.boons ?? []) {
        const boon = boonOf(root, taken);
        if (boon) {
            process({ holder: boon, record: taken, self: boon, source: refOf(taken) ?? 'custom' });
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
                process({ holder: { choose: node.choose }, record, self: node, source: path });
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

    const advanced = new Set(picks.filter((p) => p.advance && p.node?.type === 'basic_move')
        .map((p) => p.path));

    return {
        picks,
        crosses,
        attached,
        effects,
        replaced,
        ratings,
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

const costOfTaken = (playbook, taken) => taken?.cost
    ?? costOf(playbook, improvementOf(playbook, taken)?.improvement.id);

// Each level up earns one improvement (DESIGN.md: level is separate from improvements).
// Leveling down leaves improvements the level no longer pays for: the most recently taken
// are disabled (choices kept, no effect) until the hunter levels back up.
const improvementBudget = (h) => {
    let spent = 0;
    const disabled = new Set();
    for (const taken of takenImprovements(h)) {
        const cost = costOfTaken(h.playbook, taken);
        if (disabled.size || spent + cost > h.level) {
            disabled.add(toRaw(taken));
        } else {
            spent += cost;
        }
    }
    return { unspent: disabled.size ? 0 : h.level - spent, disabled };
};

/**
 * How many more improvements would be disabled if the hunter were at another level.
 * @param {object} h The hunter
 * @param {number} level The other level
 * @returns {number} Improvements newly disabled (0 for a higher level)
 */
const newlyDisabledAt = (h, level) => Math.max(0,
    improvementBudget({ ...h, level }).disabled.size - improvementBudget(h).disabled.size);

const unspentImprovements = (h) => improvementBudget(h).unspent;
const isDisabled = (h, taken) => improvementBudget(h).disabled.has(toRaw(taken));

// Would this effect push a rating past its max? ("Get +1 Weird, max +3")
const overMax = (effect, state) => effect.rating !== undefined && effect.max !== undefined
    && state.ratings[effect.rating] + (effect.add ?? 0) > effect.max;

// The improvement lists, each with whether it's unlocked yet.
// `levelsBefore`: level ups completed before the one this improvement is for.
const improvementLists = (h, levelsBefore) => improvementListsOf(h.playbook)
    .map((list) => {
        const requires = list.requires ?? {};
        const unlocked = (requires.level === undefined || levelsBefore >= requires.level)
            && (requires.improvements === undefined
                || takenImprovements(h).length >= requires.improvements);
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
    for (const rule of rulesOf(improvement)) {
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
    verbOf, countOf, findImprovement, improvementOf, improvementRef, refOf, isText,
    choiceSet, grantRecord, pickRecord, toggleChoice, toggleReplaced, setReplacement, setTextChoice,
    setOnlyChoice, boonOf, takenBoons, listRules,
    gettingStartedRules, chosenFor,
    advancesBasicMoves,
    hunterState, picksUnder, crossedUnder, attachedTo, basicMovesByRating,
    takenImprovements, costOf, improvementBudget, newlyDisabledAt, unspentImprovements, isDisabled,
    overMax, improvementLists, improvementBlocked,
    applyOneOffEffects,
};
