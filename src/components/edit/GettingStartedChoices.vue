<template>
<div v-for="section in sections" :key="section.step.id">
    <GrantedItems v-if="section.granted.length" :items="section.granted" />
    <div v-for="{ rule, step, set, extra, container, key, replacedBy } in section.rules" :key="key">
        <p v-if="replacedBy" class="note">Replaced by a boon: {{ replacedBy.name }}</p>
        <template v-else>
            <!-- a rule picking from one of the container's sub-lists (Monster Breed's Origin) -->
            <template v-if="container !== from">
                <p class="name sub-list-name">{{ nameOf(container) }}:</p>
                <MarkdownText :text="shown(lookup(container, hunter.playbook), 'description')" />
            </template>
            <ChooseRule
                :rule="rule"
                :self="step"
                :set="set"
                :extra="extra"
            />
        </template>
    </div>
</div>
</template>

<script setup>
// The getting_started grants and choices in one container (a feature, the moves list, the
// starting gear) or its sub-lists, so each can be shown in its own section of the edit page:
// step by step, what the step grants, then what it picks.
import { computed } from 'vue';
import { stepsOf } from '@/Hunter';
import { useHunter, useHunterState, usePageText } from '@/HunterContext';
import {
    gettingStartedRules, grantsOf, replacementsOf, shownRules,
} from '@/HunterState';
import { lookup, pathOf } from '@/PlaybookData';
import ChooseRule from './ChooseRule.vue';
import GrantedItems from './GrantedItems.vue';
import MarkdownText from '../shared/MarkdownText.vue';

const props = defineProps({
    from: { type: String, required: true }, // absolute path of the container
});

const hunter = useHunter();
const state = useHunterState();
const shown = usePageText();

const inside = (path) => path === props.from || !!path?.startsWith(`${props.from}.`);

const sections = computed(() => {
    const h = hunter.value;
    const replaced = replacementsOf(h);
    const rules = gettingStartedRules(h).filter(({ container }) => inside(container));
    return stepsOf(h.playbook).map((step) => {
        // a step a boon replaces shows that instead (its first rule)
        const granted = replaced.has(pathOf(step, h.playbook))
            ? []
            : grantsOf(step, h.getting_started?.[step.id], h.playbook)
                .filter(({ path }) => inside(path))
                .map((item) => ({ ...item, replacedBy: replaced.get(item.path)?.boon }));
        const own = rules.filter((r) => r.step === step);
        return { step, granted, rules: shownRules(own, state.value) };
    }).filter((section) => section.granted.length || section.rules.length);
});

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
