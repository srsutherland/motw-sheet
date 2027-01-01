<template>
<section class="view-improvements">
    <h2>Improvements</h2>
    <p v-if="!taken.length"><em>None yet.</em></p>
    <ol>
        <li
            v-for="{ level, improvement, list, chosen, disabled } in taken"
            :key="level"
            :value="level"
            :class="{ disabled }"
        >
            <MarkdownText :text="improvement.description" inline />
            <span v-if="chosen.length">: {{ chosen.join(', ') }}</span>
            <span v-if="list.id === 'mythic'" class="tag"> (Mythic)</span>
            <em v-if="disabled"> (disabled: above your current level)</em>
        </li>
    </ol>
</section>
</template>

<script setup>
// Improvements taken, numbered by the level they were taken at, each with what was chosen for it
// ("Take another Spell-Slinger move: Third Eye")
import { computed } from 'vue';
import { useHunter } from '@/HunterContext';
import {
    chosenFor, improvementLevels, improvementOf, isDisabled, labelOf,
} from '@/HunterState';
import MarkdownText from '../shared/MarkdownText.vue';

const hunter = useHunter();

// Read from the improvement's own record, so disabled improvements show their choices too
const taken = computed(() => {
    const levels = improvementLevels(hunter.value);
    return hunter.value.improvements
        .map((record, index) => ({
            ...improvementOf(hunter.value.playbook, record), // { improvement, list }
            level: levels[index],
            disabled: isDisabled(hunter.value, record),
            record,
        }))
        .filter(({ improvement, record }) => improvement && !record.pending)
        .map((item) => ({
            ...item,
            chosen: chosenFor(hunter.value.playbook, item.improvement, item.record)
                .map(labelOf),
        }));
});
</script>

<style scoped>
.view-improvements {
    max-width: 40em;
}

.disabled {
    opacity: 0.6;
}

.tag {
    color: gray;
}
</style>
