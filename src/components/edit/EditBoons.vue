<template>
<section id="boons">
    <fieldset>
        <legend>Boons</legend>
        <p class="note">
            Granted from outside your sheet: by the Keeper, another hunter, or homebrew.
        </p>
        <div v-for="{ taken, index, boon } in takenWithIndex" :key="index" class="boon">
            <p>
                <strong>{{ boon.name }}</strong>:
                <MarkdownText :text="boon.description" inline />
                <button class="small" title="Remove" @click="remove(index, boon)">✕</button>
            </p>
            <ChooseRule
                v-for="(rule, i) in rulesOf(boon)"
                :key="i"
                :rule="rule"
                :self="boon"
                :set="choiceSet(taken, boon, i)"
            />
            <UsermodChoices :boon="boon" :taken="taken" />
        </div>
        <button class="small" @click="picking = true">Add a boon</button>
    </fieldset>
    <BoonPicker v-if="picking" @done="picking = false" />
</section>
</template>

<script setup>
// Boons taken, with their choices; "Add a boon" takes new ones
import { computed, ref } from 'vue';
import { rulesOf } from '@/Hunter';
import { useHunter } from '@/HunterContext';
import { boonOf, choiceSet } from '@/HunterState';
import MarkdownText from '../shared/MarkdownText.vue';
import BoonPicker from './BoonPicker.vue';
import ChooseRule from './ChooseRule.vue';
import UsermodChoices from './UsermodChoices.vue';

const hunter = useHunter();
const picking = ref(false);

// Taken boons with their index in hunter.boons (the same boon can be taken more than once)
const takenWithIndex = computed(() => hunter.value.boons
    .map((taken, index) => ({ taken, index, boon: boonOf(hunter.value.playbook, taken) }))
    .filter(({ taken, boon }) => boon && !taken?.pending));

/**
 * Removes a boon, after confirming.
 * @param {number} index - its index in hunter.boons
 * @param {object} boon - its definition
 * @returns {void}
 */
const remove = (index, boon) => {
    if (confirm(`Remove ${boon.name}?\n\nIts choices will be lost.`)) {
        hunter.value.boons.splice(index, 1);
    }
};
</script>

<style scoped>
.boon {
    margin-bottom: 1em;
}

.note {
    opacity: 0.7;
    font-size: 0.9em;
}
</style>
