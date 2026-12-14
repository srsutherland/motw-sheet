<template>
<span class="choice-pill">
    <button
        class="pill"
        :data-unmet="unmet || null"
        :title="labels.length ? 'Change' : 'Choose'"
        @click="open"
    >
        <template v-if="labels.length">
            <template v-for="(label, n) in labels" :key="n">
                <template v-if="n">, </template>
                <MarkdownText :text="label" inline />
            </template>
        </template>
        <template v-else>Choose…</template>
    </button>
    <dialog
        v-if="opened"
        ref="dialog"
        class="choice-dialog"
        @close="opened = false"
    >
        <p v-if="heading"><strong><MarkdownText :text="heading" inline /></strong></p>
        <ChooseRule
            :rule="rule"
            :self="holder"
            :root="root"
            :set="set"
        />
        <button @click="dialog.close()">Done</button>
    </dialog>
</span>
</template>

<script setup>
// One choose rule as a button showing what was chosen; it opens the rule's options in a popup.
import { computed, nextTick, ref } from 'vue';
import { rulesOf } from '@/Hunter';
import { useHunter } from '@/HunterContext';
import {
    choiceSet, chosenFor, chosenForRule, countOf, labelOf, pickRecord, verbOf,
} from '@/HunterState';
import MarkdownText from '../shared/MarkdownText.vue';
import ChooseRule from './ChooseRule.vue';

const props = defineProps({
    holder: { type: Object, required: true }, // the object the rule is written in
    record: { type: [Object, String], required: true }, // the hunter's record of the holder
    index: { type: Number, default: 0 }, // which of the holder's rules
    root: Object, // the playbook its references are relative to (default: the hunter's)
    heading: String, // shown above the options (markdown)
});

const hunter = useHunter();
const dialog = ref(null);
// The popup (and its options) exists only while open
const opened = ref(false);

const base = computed(() => props.root ?? hunter.value.playbook);
const rule = computed(() => rulesOf(props.holder)[props.index]);
const set = computed(() => choiceSet(props.record, props.holder, props.index));

// What was chosen, with an option's own choices in parentheses ("Practitioner (Wards)")
const labels = computed(() => chosenForRule(base.value, props.holder, props.record, props.index)
    .map((entry) => {
        const own = verbOf(rule.value) === 'pick' && entry.node?.choose
            ? chosenFor(base.value, entry.node, pickRecord(set.value, entry.written))
                .map(labelOf)
            : [];
        return own.length ? `${labelOf(entry)} (${own.join(', ')})` : labelOf(entry);
    }));

const unmet = computed(() => (set.value?.chosen ?? []).length
    < (rule.value.min ?? countOf(rule.value)));

const open = async () => {
    opened.value = true;
    await nextTick();
    dialog.value.showModal();
};
</script>

<style scoped>
.pill {
    max-width: 100%;
    margin: 0.15em 0;
    padding: 0.15em 0.75em;
    border: 1px solid var(--color-button-border);
    border-radius: 1em;
    background-color: var(--color-button-background);
    color: inherit;
    text-align: left;
    cursor: pointer;
}

.pill[data-unmet] {
    border-color: var(--color-warning, darkorange);
    color: var(--color-warning, darkorange);
}

.choice-dialog {
    max-width: 40em;
    max-height: 90vh;
    overflow-y: auto;
    background-color: var(--color-dialog-background, white);
    color: inherit;
}

.choice-dialog > button {
    margin-top: 0.5em;
    cursor: pointer;
}
</style>
