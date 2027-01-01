<template>
<div v-if="!state.unmet.has(toRaw(set))" class="choose-rule">
    <!-- a rule picking from one of its object's sub-lists (Mobility's good things) -->
    <p v-if="subList?.name" class="name group-name">{{ headingOf(subList.name) }}</p>
    <p v-if="!optionalText" class="status" :class="{ unmet: remaining > 0 || unmetLimits.length }">
        {{ verbLabel }} {{ countLabel }}
        <span v-if="remaining > 0"> ({{ remaining }} left)</span>
        <span v-for="limit in unmetLimits" :key="limit"> · {{ limit }}</span>
    </p>
    <div v-for="group in groups" :key="group.key" class="group">
        <p v-if="group.name" class="name group-name">{{ headingOf(group.name) }}</p>
        <ul class="options">
            <li
                v-for="entry in group.entries"
                :key="entry.key"
                :class="{ disabled: isDisabled(entry) }"
            >
                <label :class="{ crossed: verb === 'cross' && isChosen(entry) }">
                    <!-- a write-your-own among other options gets a checkbox too -->
                    <WriteIn
                        v-if="entry.textbox"
                        :type="onlyTextboxes ? '' : 'checkbox'"
                        :checked="isChosen(entry)"
                        :text="textOf(entry)"
                        :disabled="isDisabled(entry)"
                        :owner="set"
                        :id="entry.key"
                        :placeholder="optionalText ? 'name or details' : undefined"
                        @check="checkText(entry, $event)"
                        @text="textChoices.get(entry.key).text = $event"
                        @uncheck="removeText(entry)"
                    />
                    <input
                        v-else
                        type="checkbox"
                        :checked="isChosen(entry) || takenElsewhere(entry)"
                        :disabled="isDisabled(entry)"
                        @change="toggle(entry)"
                    />
                    <span v-if="entry.node">
                        <strong v-if="entry.node.name">{{ entry.node.name }}</strong>
                        <span v-if="entry.node.name && shown(entry.node, 'description')">: </span>
                        <MarkdownText
                            :text="shown(entry.node, 'description')"
                            :node="entry.node"
                            inline
                        />
                        <span v-if="entry.node.tags?.length" class="tags">
                            ({{ entry.node.tags.join(' ') }})
                        </span>
                    </span>
                    <MarkdownText v-else-if="entry.literal" :text="entry.text" inline />
                    <span v-else-if="entry.writtenIn">{{ entry.written.text }}</span>
                    <span v-if="takenElsewhere(entry)" class="note">
                        ({{ advancing ? 'already advanced' : 'already have' }})
                    </span>
                    <span v-else-if="atMax(entry)" class="note">(already at max)</span>
                </label>
                <MoveDetails :details="shown(entry.node, 'details')" />
                <!-- an option with its own choice: Practitioner, Arcane Reputation... -->
                <div v-if="isChosen(entry) && verb === 'pick' && entry.node?.choose" class="nested">
                    <ChooseRule
                        v-for="(nested, i) in rulesOf(entry.node)"
                        :key="i"
                        :rule="nested"
                        :self="entry.node"
                        :set="choiceSet(recordOf(entry), entry.node, i)"
                    />
                </div>
                <!-- replace: what it's replaced with -->
                <div v-if="isChosen(entry) && verb === 'replace'" class="nested">
                    <p class="name group-name">With:</p>
                    <ul class="options">
                        <li v-for="option in replacementsFor(entry)" :key="option.key">
                            <label>
                                <input
                                    type="radio"
                                    :name="`${uid}-${entry.key}`"
                                    :checked="refOf(replacementOf(entry)) === option.written"
                                    @change="replaceWith(entry, option)"
                                />
                                <strong v-if="option.node?.name">{{ option.node.name }}</strong>
                                <MarkdownText v-else :text="option.text" inline />
                            </label>
                        </li>
                        <li v-if="rule.custom">
                            <label>
                                <WriteIn
                                    :type="replacementsFor(entry).length ? 'radio' : ''"
                                    :name="`${uid}-${entry.key}`"
                                    :checked="isText(replacementOf(entry))"
                                    :text="replacementText(entry)"
                                    :owner="set"
                                    :id="`with:${entry.key}`"
                                    @check="replaceWithText(entry, $event)"
                                    @text="replaceWithText(entry, $event)"
                                    @uncheck="unreplaceText(entry)"
                                />
                            </label>
                        </li>
                    </ul>
                </div>
            </li>
        </ul>
    </div>
    <p v-if="!entries.length" class="note">Nothing available to choose from yet.</p>
</div>
</template>

<script>
// Options unpicked, by choice set: for as long as the page is open (a popup closing included)
const unpicked = new WeakMap(); // set -> Map(written -> record)
</script>

<script setup>
// One `choose` rule (docs/Schema Notes.md: "Choosing"): its options, the hunter's
// choices for it, and its limits. Fewer than the full count is always allowed;
// going over a limit needs "bend the rules" (provided by the edit page).
import { computed, inject, ref, toRaw, useId } from 'vue';
import { asList, makeRecord, rulesOf } from '@/Hunter';
import { useHunter, useHunterState, usePageText } from '@/HunterContext';
import { TEXTBOX, lookup, optionsOf, pathOf, refPath, resolve } from '@/PlaybookData';
import {
    addTextChoice, advancesBasicMoves, choiceSet, countOf, fillFirst, headingOf, isChoiceOf,
    isText, leadsToOption, makeRoom, overMax, pickRecord, refOf, removeChoice, setReplacement,
    toggleChoice, toggleReplaced, verbOf,
} from '@/HunterState';
import MarkdownText from '../shared/MarkdownText.vue';
import MoveDetails from '../shared/MoveDetails.vue';
import WriteIn from './WriteIn.vue';

const props = defineProps({
    rule: { type: Object, required: true },
    self: Object, // the object the rule is written in, for @this
    set: Object, // the hunter's { from, chosen } for this rule (HunterState.js: choiceSet)
    extra: { type: Array, default: () => [] }, // rules adding to its count (shownRules)
    root: Object, // the playbook its references are relative to (default: the hunter's)
});

const hunter = useHunter();
const state = useHunterState();
const shown = usePageText();
const bendRules = inject('bendRules', ref(false));

const verb = computed(() => verbOf(props.rule));
// The rule, then those adding to it now, each with its own choice set
const parts = computed(() => [props, ...props.extra.filter(({ met }) => met)]);
const sum = (numbers) => numbers.reduce((total, n) => total + n, 0);
const count = computed(() => sum(parts.value.map(({ rule }) => countOf(rule))));
const minimum = computed(() => sum(parts.value.map(({ rule }) => rule.min ?? countOf(rule))));
const VERB_LABELS = {
    pick: 'Pick', cross: 'Cross off', remove: 'Remove', attach: 'Attach to', replace: 'Replace',
};
const verbLabel = computed(() => VERB_LABELS[verb.value]);

// "Mark two basic moves as advanced": picks moves you already have
const advancing = computed(() => advancesBasicMoves(props.self));
const isThisSet = (set) => parts.value.some((part) => set === toRaw(part.set));

const base = computed(() => props.root ?? hunter.value.playbook);

const containerPath = computed(() => refPath(props.rule.from, base.value, props.self));

const subList = computed(() => {
    const selfPath = props.self && pathOf(props.self, base.value);
    return selfPath && containerPath.value.startsWith(`${selfPath}.`)
        ? lookup(containerPath.value, base.value)
        : null;
});

const uid = useId(); // radio group names

const options = computed(() => optionsOf(props.rule.from, base.value, props.self));

// What the rule's own holder grants: not offered (a step shows its grants above its rules)
const grantedHere = computed(() => new Set(asList(props.self?.grant)
    .map((ref) => pathOf(resolve(ref, base.value, props.self), base.value))));

// Picks and options by path, or by text for plain-string options
const keyOf = (item) => item.path ?? (item.literal ? `text:${item.text}` : null);

// The hunter's current picks from the container (or its sub-lists), from other sources
const picked = computed(() => {
    const path = containerPath.value;
    return new Set(state.value.picks
        .filter((p) => keyOf(p) && !isThisSet(p.set)
            && (p.container === path || p.path?.startsWith(`${path}.`)))
        .map(keyOf));
});

// What the hunter wrote in for the container (their prey), as options to remove or replace.
// What this rule removed is no longer picked, but stays listed (checked).
const writtenIn = computed(() => {
    const texts = [
        ...chosen.value.filter(isText),
        ...state.value.picks.filter((p) => !p.path && !p.literal && !isThisSet(p.set)
            && p.container === containerPath.value),
    ].map(({ text }) => text);
    return [...new Set(texts)].map((text) => ({
        key: `written:${text}`, writtenIn: true, written: { ref: TEXTBOX, text },
    }));
});

// For "remove", "attach" and "replace", the options are the hunter's current picks from the
// container (or its sub-list: an extra attaches to one of your bases); so are they for "cross"
// when the container's options are picked (your curse), not had (Tools and Techniques).
const entries = computed(() => {
    const has = picked.value;
    if (['remove', 'attach', 'replace'].includes(verb.value)
        || (verb.value === 'cross' && has.size)) {
        const had = options.value.filter((entry) => !entry.textbox
            && (has.has(keyOf(entry)) || isChosen(entry)));
        return ['remove', 'replace'].includes(verb.value) ? [...had, ...writtenIn.value] : had;
    }
    // only moves with an advanced result can be marked advanced (not Big Magic)
    if (advancing.value) {
        return options.value.filter((entry) => entry.node?.advanced);
    }
    return options.value.filter((entry) => !grantedHere.value.has(entry.path));
});

const groups = computed(() => {
    const list = [];
    for (const entry of entries.value) {
        const group = entry.group;
        const key = group ? pathOf(group, base.value) ?? group : '';
        let found = list.find((g) => g.key === key);
        if (!found) {
            // "@*." lists group by playbook name (a string)
            const name = typeof group === 'string' ? group : group?.name;
            found = { key, name, node: group, entries: [] };
            list.push(found);
        }
        found.entries.push(entry);
    }
    return list;
});

const chosenIn = (set) => (set?.chosen ?? [])
    .filter((choice) => leadsToOption(choice, options.value));
const chosen = computed(() => parts.value.flatMap(({ set }) => chosenIn(set)));
// "3", "up to 1" (`"min": 0`, optional), "1 or 2", "at least 2" (as many as there are)
const countLabel = computed(() => {
    const max = count.value;
    const min = minimum.value;
    if (min >= max) {
        return `${max}`;
    }
    if (min === 0) {
        return `up to ${max}`;
    }
    if (max >= entries.value.length) {
        return `at least ${min}`;
    }
    return `${min} ${max - min === 1 ? 'or' : 'to'} ${max}`;
});
const remaining = computed(() => Math.max(0, minimum.value - chosen.value.length));

// The rule whose choice set a new choice goes in: the first with room (bending the rules: this)
const openPart = () => (parts.value
    .find(({ rule, set }) => set && chosenIn(set).length < countOf(rule)) ?? props);

// Add a choice to it: `add(set)`
const addTo = ({ rule, set }, add) => {
    makeRoom(set, countOf(rule), options.value);
    return add(set);
};

const recordOf = (entry) => parts.value.map(({ set }) => pickRecord(set, entry.written))
    .find(Boolean) ?? null;

// Which free-text choice each write-in holds: the one it added, while it lasts; the rest
// (as loaded) in order. So removing one doesn't move another's text into its write-in.
const addedBy = new Map(); // entry key -> the choice (raw)
const textChoices = computed(() => {
    const texts = chosen.value.filter(isText);
    const boxes = entries.value.filter((entry) => entry.textbox);
    const held = new Map();
    for (const box of boxes) {
        const own = texts.find((text) => toRaw(text) === addedBy.get(box.key));
        if (own) {
            held.set(box.key, own);
        }
    }
    const rest = texts.filter((text) => ![...held.values()].includes(text));
    for (const box of boxes) {
        if (!held.has(box.key) && rest.length) {
            held.set(box.key, rest.shift());
        }
    }
    return held;
});
const textOf = (entry) => textChoices.value.get(entry.key)?.text ?? '';

// A write-in is chosen from when it's checked, empty while it's written (it counts).
const isChosen = (entry) => (entry.textbox
    ? textChoices.value.has(entry.key)
    : chosen.value.some((choice) => isChoiceOf(choice, entry.written)));

// Picked or gained through another source (another improvement, a grant...).
const takenElsewhere = (entry) => {
    // "remove", "attach" and "replace" choose from what you already have
    if (entry.textbox || isChosen(entry) || ['remove', 'attach', 'replace'].includes(verb.value)) {
        return false;
    }
    const s = state.value;
    if (entry.literal) {
        return s.picks.some((p) => p.literal && p.text === entry.text
            && p.container === containerPath.value && !isThisSet(p.set));
    }
    if (verb.value === 'cross') {
        return s.crosses.some((c) => c.path === entry.path && !isThisSet(c.set));
    }
    if (advancing.value) {
        return s.picks.some((p) => p.advance && p.path === entry.path && !isThisSet(p.set));
    }
    return s.gained.some((g) => g.path === entry.path)
        || s.picks.some((p) => p.path === entry.path && !p.advance && !isThisSet(p.set));
};

// Per sub-list limits, e.g. { "@combat_magic.bases": { "min": 1 } }
const limits = computed(() => Object.entries(props.rule.limits ?? {}).map(([ref, limit]) => {
    const path = refPath(ref, base.value, props.self);
    const group = groups.value.find((g) => g.key === path);
    const inGroup = group ? group.entries.filter(isChosen).length : 0;
    return { path, name: group?.name ?? ref, inGroup, ...limit };
}));

const unmetLimits = computed(() => limits.value
    .filter((limit) => limit.min !== undefined && limit.inGroup < limit.min)
    .map((limit) => `at least ${limit.min} from ${limit.name}`));

// An option whose effect would push a rating past its max ("+1 to any rating, max +3")
const atMax = (entry) => !isChosen(entry)
    && (entry.node?.effects ?? []).some((effect) => overMax(effect, state.value));

const isDisabled = (entry) => {
    if (isChosen(entry)) {
        return false;
    }
    // had already: bending the rules doesn't make it yours twice
    if (!props.set || takenElsewhere(entry)) {
        return true;
    }
    if (bendRules.value) {
        return false;
    }
    if (atMax(entry) || chosen.value.length >= count.value) {
        return true;
    }
    const groupPath = entry.group ? pathOf(entry.group, base.value) : null;
    return limits.value.some((limit) => limit.path === groupPath && limit.max !== undefined
        && limit.inGroup >= limit.max);
};

// An option unpicked keeps its own choices (Mobility's good and bad things), to pick again
const toggle = (entry) => {
    if (verb.value === 'replace') {
        toggleReplaced(props.set, entry.written);
        return;
    }
    const set = toRaw(props.set);
    if (!unpicked.has(set)) {
        unpicked.set(set, new Map());
    }
    const kept = unpicked.get(set);
    const holding = parts.value.find((part) => part.set.chosen
        .some((choice) => isChoiceOf(choice, entry.written)));
    const pick = (into) => toggleChoice(into, entry, kept.get(entry.written));
    const removed = holding ? pick(holding.set) : addTo(openPart(), pick);
    if (removed) {
        kept.set(entry.written, toRaw(removed));
        fillFirst(parts.value);
    } else {
        // (left in one that doesn't apply now)
        for (const { set: other } of props.extra.filter(({ met }) => !met)) {
            removeChoice(other, other.chosen.find((choice) => refOf(choice) === entry.written));
        }
        kept.delete(entry.written);
    }
};

// What can replace a pick: the container's options you don't have, that aren't replacing another
// (written in, if `custom`)
const replacementsFor = (entry) => {
    const others = chosen.value.filter((choice) => !isChoiceOf(choice, entry.written))
        .map((choice) => refOf(choice.with));
    return options.value.filter((option) => !option.textbox && option.written !== entry.written
        && !picked.value.has(keyOf(option)) && !others.includes(option.written));
};

const replacementOf = (entry) => chosen.value
    .find((choice) => isChoiceOf(choice, entry.written))?.with;

const replacementText = (entry) => {
    const replacement = replacementOf(entry);
    return isText(replacement) ? replacement.text : '';
};

const replaceWith = (entry, option) => setReplacement(props.set, entry.written,
                                                      makeRecord(option.written, option.node));

// written in (empty while it's written)
const replaceWithText = (entry, text) => setReplacement(props.set, entry.written,
                                                        { ref: TEXTBOX, text });

const unreplaceText = (entry) => {
    if (isText(replacementOf(entry))) {
        setReplacement(props.set, entry.written, null);
    }
};

const onlyTextboxes = computed(() => entries.value.every((entry) => entry.textbox));
// one write-in that can be left empty (a contact's name): only the field is shown
const optionalText = computed(() => onlyTextboxes.value && entries.value.length === 1
    && minimum.value === 0);

const checkText = (entry, text) => {
    const choice = addTo(openPart(), (set) => addTextChoice(set, text));
    addedBy.set(entry.key, choice);
};

const removeText = (entry) => {
    const text = textChoices.value.get(entry.key);
    parts.value.forEach(({ set }) => removeChoice(set, text));
    fillFirst(parts.value);
};
</script>

<style scoped>
.choose-rule ul.options {
    list-style: none;
    padding-left: 0.5em;
    margin: 0.25em 0;
}

.choose-rule li {
    margin: 0.25em 0;
}

.status {
    margin: 0.25em 0;
    font-style: italic;
}

.status.unmet {
    color: var(--color-warning, darkorange);
}

.group-name {
    margin: 0.5em 0 0;
    font-weight: bold;
}

.disabled {
    opacity: 0.5;
}

.crossed > span {
    text-decoration: line-through;
}

.tags,
.note {
    opacity: 0.7;
    font-size: 0.9em;
    margin-left: 0.3em;
}

.textbox {
    width: 12em;
}

.nested {
    margin-left: 1.5em;
    border-left: 2px solid var(--color-button-border);
    padding-left: 0.5em;
}
</style>
