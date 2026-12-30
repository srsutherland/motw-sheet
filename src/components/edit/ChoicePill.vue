<template>
<PillPopup v-if="applies" :labels="labels" :unmet="unmet" :heading="heading">
    <ChooseRule
        :rule="rule"
        :self="holder"
        :root="root"
        :set="set"
    />
</PillPopup>
</template>

<script setup>
// One choose rule as a button showing what was chosen; it opens the rule's options in a popup.
import { computed, toRaw } from 'vue';
import { rulesOf } from '@/Hunter';
import { useHunter, useHunterState } from '@/HunterContext';
import {
    choiceSet, chosenFor, chosenForRule, countOf, labelOf, leadsToOption, pickRecord, verbOf,
} from '@/HunterState';
import { optionsOf } from '@/PlaybookData';
import ChooseRule from './ChooseRule.vue';
import PillPopup from './PillPopup.vue';

const props = defineProps({
    holder: { type: Object, required: true }, // the object the rule is written in
    record: { type: [Object, String], required: true }, // the hunter's record of the holder
    index: { type: Number, default: 0 }, // which of the holder's rules
    root: Object, // the playbook its references are relative to (default: the hunter's)
    heading: String, // shown above the options (markdown)
});

const hunter = useHunter();
const state = useHunterState();

const base = computed(() => props.root ?? hunter.value.playbook);
const rule = computed(() => rulesOf(props.holder)[props.index]);
const set = computed(() => choiceSet(props.record, props.holder, props.index));
// (its `requires`)
const applies = computed(() => !state.value.unmet.has(toRaw(set.value)));

// What was chosen, with an option's own choices in parentheses ("Practitioner (Wards)")
const labels = computed(() => chosenForRule(base.value, props.holder, props.record, props.index)
    .map((entry) => {
        const own = verbOf(rule.value) === 'pick' && entry.node?.choose
            ? chosenFor(base.value, entry.node, pickRecord(set.value, entry.written))
                .map(labelOf)
            : [];
        return own.length ? `${labelOf(entry)} (${own.join(', ')})` : labelOf(entry);
    }));

const unmet = computed(() => {
    const options = optionsOf(rule.value.from, base.value, props.holder);
    const chosen = (set.value?.chosen ?? []).filter((choice) => leadsToOption(choice, options));
    return chosen.length < (rule.value.min ?? countOf(rule.value));
});
</script>
