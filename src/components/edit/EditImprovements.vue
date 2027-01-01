<template>
<section id="improvements">
    <fieldset>
        <legend>Improvements</legend>
        <p>
            <em>Level {{ hunter.level }}</em>
            <span v-if="newLevel !== null" class="set-level">
                <input
                    v-model.number="newLevel"
                    type="number"
                    min="0"
                    step="1"
                    aria-label="New level"
                    @keyup.enter="setLevel"
                />
                <button class="small" @click="setLevel">Set</button>
                <button class="small" @click="newLevel = null">Cancel</button>
            </span>
            <button
                v-else
                class="small"
                title="Set the level directly (existing hunters)"
                @click="newLevel = hunter.level"
            >
                Set level
            </button>
            <AdvancementButton />
        </p>
        <ol>
            <li
                v-for="{ taken, index, level, improvement, list } in takenWithIndex"
                :key="level"
                :value="level"
                class="improvement"
            >
                <div :class="{ 'disabled-improvement': isDisabled(hunter, taken) }">
                    <MarkdownText :text="improvement.description" inline />
                    <span v-if="list.id === 'mythic'" class="tag"> (Mythic)</span>
                    <em v-if="isDisabled(hunter, taken)"> (disabled: above your current level)</em>
                    <IconButton
                        :icon="faXmark"
                        title="Remove (refund)"
                        @click="remove(index, improvement)"
                    />
                </div>
                <div v-if="rulesOf(improvement).length" class="choices">
                    <ChoicePill
                        v-for="(rule, i) in rulesOf(improvement)"
                        :key="i"
                        :holder="improvement"
                        :record="taken"
                        :index="i"
                        :heading="improvement.description"
                    />
                </div>
            </li>
        </ol>
        <!-- a long list: another at the bottom -->
        <AdvancementButton v-if="takenWithIndex.length > 3 && unspentImprovements(hunter)" />
    </fieldset>
</section>
</template>

<script setup>
// Improvements taken, numbered by the level they were taken at, each choice a button that
// opens it; Advancement takes new ones
import { computed, ref } from 'vue';
import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { rulesOf } from '@/Hunter';
import { useHunter } from '@/HunterContext';
import {
    improvementLevels, improvementOf, isDisabled, newlyDisabledAt, unspentImprovements,
} from '@/HunterState';
import IconButton from '../shared/IconButton.vue';
import MarkdownText from '../shared/MarkdownText.vue';
import AdvancementButton from './AdvancementButton.vue';
import ChoicePill from './ChoicePill.vue';

const hunter = useHunter();

// Taken improvements with their index in hunter.improvements (for their source keys)
const takenWithIndex = computed(() => {
    const levels = improvementLevels(hunter.value);
    return hunter.value.improvements
        .map((taken, index) => ({
            ...improvementOf(hunter.value.playbook, taken), // { improvement, list }
            taken,
            index,
            level: levels[index],
        }))
        .filter(({ taken, improvement }) => improvement && !taken.pending);
});

// The level being typed into "Set level" (null: not setting it)
const newLevel = ref(null);

/**
 * Sets the level from the "Set level" field, after confirming if that disables improvements.
 * @returns {void}
 */
const setLevel = () => {
    const h = hunter.value;
    const level = newLevel.value;
    if (!Number.isInteger(level) || level < 0) {
        return;
    }
    const disabling = newlyDisabledAt(h, level);
    const plural = disabling > 1 ? 's' : '';
    if (disabling && !confirm(`Set level to ${level}?\n\n${disabling} improvement${plural}`
        + ' will be disabled (choices kept) until you level up again.')) {
        return;
    }
    h.level = level;
    newLevel.value = null;
};

/**
 * Removes a taken improvement, after confirming.
 * @param {number} index Its index in hunter.improvements
 * @param {object} improvement The playbook's improvement
 * @returns {void}
 */
const remove = (index, improvement) => {
    if (confirm(`Remove this improvement?\n\n${improvement.description}\n\nIts choices will be lost.`)) {
        hunter.value.improvements.splice(index, 1);
    }
};
</script>

<style scoped>
.disabled-improvement {
    opacity: 0.6;
}

ol {
    margin: 0.5em 0;
}

.improvement {
    margin: 0.6em 0;
}

.choices {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.5em;
}

.tag {
    color: gray;
}

.set-level input {
    width: 4em;
    margin-left: 0.5em;
}
</style>
