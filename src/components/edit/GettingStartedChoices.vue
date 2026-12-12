<template>
<div v-for="{ rule, step, set, container, key, replacedBy } in rules" :key="key">
    <p v-if="replacedBy" class="note">Replaced by a boon: {{ replacedBy.name }}</p>
    <template v-else>
        <!-- a rule picking from one of the container's sub-lists (Monster Breed's Origin) -->
        <template v-if="container !== from">
            <p class="sub-list-name">{{ nameOf(container) }}:</p>
            <MarkdownText :text="shown(lookup(container, hunter.playbook), 'description')" />
        </template>
        <ChooseRule
            :rule="rule"
            :self="step"
            :set="set"
        />
    </template>
</div>
</template>

<script setup>
// The getting_started choices that pick from one container (a feature, the moves list,
// the starting gear) or its sub-lists, so each can be shown in its own section of the
// edit page.
import { computed } from 'vue';
import { useHunter, usePageText } from '@/HunterContext';
import { gettingStartedRules } from '@/HunterState';
import { lookup } from '@/PlaybookData';
import ChooseRule from './ChooseRule.vue';
import MarkdownText from '../shared/MarkdownText.vue';

const props = defineProps({
    from: { type: String, required: true }, // absolute path of the container
});

const hunter = useHunter();
const shown = usePageText();

const rules = computed(() => gettingStartedRules(hunter.value)
    .filter(({ container }) => container === props.from
        || container.startsWith(`${props.from}.`)));

const nameOf = (path) => lookup(path, hunter.value.playbook)?.name ?? path;
</script>

<style scoped>
.sub-list-name {
    font-weight: bold;
    margin-bottom: 0;
}

.note {
    font-style: italic;
}
</style>
