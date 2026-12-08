<template>
<div class="choose-rule replace-list">
    <p class="status" :class="{ unmet: !current }">Replace {{ targetName }} with:</p>
    <ul class="options">
        <li>
            <label>
                <input
                    type="radio"
                    :name="uid"
                    :checked="!current"
                    @change="choose(null)"
                />
                <em>keep {{ targetName }}</em>
            </label>
        </li>
        <li v-for="list in lists" :key="list.key">
            <label>
                <input
                    type="radio"
                    :name="uid"
                    :checked="isChosen(list)"
                    @change="choose(list)"
                />
                {{ list.name }}
            </label>
            <!-- the list's own playbook rules for it -->
            <div v-if="isChosen(list)" class="nested">
                <MarkdownText :text="shown(list.node, 'description')" />
                <template v-for="(nested, i) in rulesOf(listRules(list.path))" :key="i">
                    <!-- a rule for one of its sub-lists (the Professional's serious weapons) -->
                    <p v-if="subListName(nested, list)" class="group-name">
                        {{ subListName(nested, list) }}:
                    </p>
                    <ChooseRule
                        :rule="nested"
                        :self="listRules(list.path)"
                        :set="choiceSet(current, listRules(list.path), i)"
                    />
                </template>
            </div>
        </li>
    </ul>
    <p v-if="!lists.length" class="note">Nothing available to choose from yet.</p>
</div>
</template>

<script setup>
// A `replace` with a `target` (docs/Schema Notes.md: "Boons"): a whole list (your starting
// gear) replaced by another (another playbook's), chosen by that list's own rules.
import { computed, useId } from 'vue';
import { makeChoices, rulesOf } from '@/Hunter';
import { useHunter, usePageText } from '@/HunterContext';
import { choiceSet, listRules, refOf, setOnlyChoice } from '@/HunterState';
import { listsOf, lookup, refPath } from '@/PlaybookData';
import MarkdownText from '../shared/MarkdownText.vue';
import ChooseRule from './ChooseRule.vue';

const props = defineProps({
    rule: { type: Object, required: true },
    self: Object, // the object the rule is written in
    set: Object, // the hunter's { chosen } for this rule
});

const hunter = useHunter();
const shown = usePageText();
const uid = useId(); // radio group name

const lists = computed(() => listsOf(props.rule.from, hunter.value.playbook, props.self));

// "your starting gear"
const targetName = computed(() => {
    const path = refPath(props.rule.target, hunter.value.playbook, props.self);
    const name = lookup(path, hunter.value.playbook)?.name
        ?? path.split('.').at(-1).replace(/_/g, ' ');
    return `your ${name.toLowerCase()}`;
});

// the list chosen, with its own choices: { ref, chosen } (or just its reference)
const current = computed(() => props.set?.chosen[0] ?? null);

/**
 * The name of the sub-list a rule picks from, if it isn't the whole list.
 * @param {object} rule - one of the list's rules (from listRules)
 * @param {object} list - from listsOf
 * @returns {string|null} e.g. "Serious weapons"
 */
const subListName = (rule, list) => {
    const path = rule.from.slice(1);
    return path === list.path ? null : lookup(path)?.name ?? path;
};
const isChosen = (list) => refOf(current.value) === list.written;

/**
 * Choose a list to replace the target with, or none (keep your own).
 * @param {object|null} list - from listsOf
 * @returns {void}
 */
const choose = (list) => {
    const choices = list && makeChoices(listRules(list.path));
    const record = list
        && (Object.keys(choices).length ? { ref: list.written, ...choices } : list.written);
    setOnlyChoice(props.set, record);
};
</script>

<style scoped>
.choose-rule ul.options {
    list-style: none;
    padding-left: 0.5em;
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
}

.nested {
    margin-left: 1.5em;
    border-left: 2px solid var(--color-button-border);
    padding-left: 0.5em;
}
</style>
