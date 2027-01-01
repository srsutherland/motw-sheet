<template>
<div v-for="mod in mods" :key="mod.index" class="usermod">
    <p class="status" :class="{ unmet: remaining(mod) > 0 }">
        Replace {{ targetName(mod) }}
        <template v-if="rule(mod)">
            with {{ rule(mod).count === 1 ? 'one' : `up to ${rule(mod).count}` }} of these
            <span v-if="remaining(mod) > 0"> ({{ remaining(mod) }} left)</span>
        </template>
        <template v-else-if="mod.with.length">with {{ nameOf(mod.with[0]) }}</template>
    </p>
    <ul v-if="rule(mod)" class="options">
        <li v-for="entry in candidatesFor(mod)" :key="entry.key">
            <label>
                <input
                    :type="rule(mod).count === 1 ? 'radio' : 'checkbox'"
                    :name="`${uid}-${mod.index}`"
                    :checked="isChosen(mod, entry)"
                    :disabled="!isChosen(mod, entry) && rule(mod).count > 1 && remaining(mod) === 0"
                    @change="toggle(mod, entry)"
                />
                <strong>{{ nameOf(entry) }}</strong>
                <span v-if="entry.node.name && entry.group" class="note">({{ entry.group }})</span>
            </label>
        </li>
    </ul>
    <!-- what replaces it: what it grants and its own choices, by its own playbook's rules -->
    <div v-for="replacement in withChoices(mod)" :key="replacement.key" class="nested">
        <p v-if="mod.with.length > 1" class="name group-name">{{ nameOf(replacement) }}:</p>
        <GrantedItems
            v-if="grantsIn(replacement).length"
            :items="grantsIn(replacement)"
            :root="replacement.base"
        />
        <ChooseRule
            v-for="nested in rulesIn(replacement)"
            :key="nested.index"
            :rule="nested.rule"
            :self="replacement.node"
            :root="replacement.base"
            :set="nested.set"
            :extra="nested.extra"
        />
    </div>
</div>
</template>

<script setup>
// A boon's usermods (docs/Schema Notes.md: "Usermods"): what each one replaces, the choice of
// what replaces it, and that replacement's own choices. Stored in the boon's record.
import { computed, useId } from 'vue';
import { rulesOf } from '@/Hunter';
import { useHunter, useHunterState } from '@/HunterContext';
import {
    candidatesOf, choiceSet, grantsOf, makeReplacementRecord, refOf, shownRules, usermodsFor,
} from '@/HunterState';
import { resolve } from '@/PlaybookData';
import ChooseRule from './ChooseRule.vue';
import GrantedItems from './GrantedItems.vue';

const props = defineProps({
    boon: { type: Object, required: true }, // its definition
    taken: { type: [Object, String], required: true }, // the hunter's record of it
    only: Number, // one usermod only: its index (default: all)
});

const hunter = useHunter();
const state = useHunterState();
const uid = useId(); // radio group names

const mods = computed(() => usermodsFor(hunter.value.playbook, props.boon, props.taken)
    .filter((mod) => props.only === undefined || mod.index === props.only));

// A `with` rule, or null for a `with` reference
const rule = (mod) => (typeof mod.usermod.with === 'string' ? null : mod.usermod.with);

const candidatesFor = (mod) => candidatesOf(mod.usermod, hunter.value.playbook, props.boon);

// A candidate's name: a step from another playbook goes by its playbook ("The Divine")
const nameOf = (entry) => entry.node.name ?? entry.group ?? entry.written;

const targetName = (mod) => {
    const node = resolve(mod.usermod.replace, hunter.value.playbook, props.boon);
    return node?.name ?? `getting started: ${node?.id ?? mod.usermod.replace}`;
};

const remaining = (mod) => (rule(mod) ? Math.max(0, rule(mod).count - mod.with.length) : 0);

const isChosen = (mod, entry) => mod.with.some((chosen) => chosen.written === entry.written);

const grantsIn = (replacement) => grantsOf(replacement.node, replacement.record,
                                           replacement.base);

const rulesIn = ({ node, record }) => {
    const entries = rulesOf(node)
        .map((each, index) => ({ rule: each, index, set: choiceSet(record, node, index) }));
    return shownRules(entries, state.value);
};

// Replacements with grants or choices of their own
const withChoices = (mod) => mod.with.filter((replacement) => grantsIn(replacement).length
    || (rulesOf(replacement.node).length && typeof replacement.record === 'object'));

/**
 * Choose or unchoose what replaces a usermod's target (one only, for a count of 1).
 * @param {object} mod - from usermodsFor
 * @param {object} entry - from candidatesOf
 * @returns {void}
 */
const toggle = (mod, entry) => {
    // (made when the boon was taken: HunterState.js, makeUsermodRecords)
    const chosen = props.taken.usermods?.[mod.index]?.chosen;
    if (!chosen) {
        return;
    }
    const at = chosen.findIndex((record) => refOf(record) === entry.written);
    if (at >= 0) {
        chosen.splice(at, 1);
    } else if (rule(mod).count === 1) {
        chosen.splice(0, chosen.length, makeReplacementRecord(entry));
    } else {
        chosen.push(makeReplacementRecord(entry));
    }
};
</script>

<style scoped>
ul.options {
    list-style: none;
    padding-left: 0.5em;
    margin: 0.25em 0;
}

li {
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

.note {
    opacity: 0.7;
    font-size: 0.9em;
    margin-left: 0.3em;
}

.nested {
    margin-left: 1.5em;
    border-left: 2px solid var(--color-button-border);
    padding-left: 0.5em;
}
</style>
