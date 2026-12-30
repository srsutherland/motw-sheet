<template>
<dialog ref="dialog" class="improvement-picker" @cancel.prevent="cancel">
    <h2>Advancement</h2>
    <MarkdownText
        v-if="hunter.playbook.improvements.description"
        :text="hunter.playbook.improvements.description"
    />

    <template v-if="pendingIndex < 0">
        <section v-for="{ key, list, unlocked } in lists" :key="key">
            <h3>{{ list.name }}</h3>
            <MarkdownText
                v-if="list.description && key !== 'basic'"
                class="list-description"
                :text="list.description"
            />
            <p v-if="key === 'mythic'" class="note">
                Homebrew: not on the paper playbook.
            </p>
            <p v-if="!unlocked" class="note">Not unlocked yet.</p>
            <ul v-else>
                <li v-for="improvement in list.options" :key="improvement.id">
                    <button
                        class="option"
                        :disabled="!!blocked(improvement)"
                        @click="choose(improvement)"
                    >
                        <MarkdownText :text="improvement.description" inline />
                    </button>
                    <span v-if="blocked(improvement)" class="note">
                        ({{ blocked(improvement) }})
                    </span>
                </li>
            </ul>
        </section>
        <button @click="cancel">Cancel</button>
    </template>

    <template v-else>
        <p><strong><MarkdownText :text="pending.description" inline /></strong></p>
        <p v-if="pending.special" class="note">
            Recorded on your sheet; work out the details with your Keeper.
        </p>
        <ChooseRule
            v-for="(rule, i) in rulesOf(pending)"
            :key="i"
            :rule="rule"
            :self="pending"
            :set="choiceSet(hunter.improvements[pendingIndex], pending, i)"
        />
        <p v-if="!complete" class="note">
            Not every choice is made yet; you can finish them later on the edit page.
        </p>
        <button @click="confirm">Take it</button>
        <button @click="back">Back</button>
    </template>
</dialog>
</template>

<script setup>
// Advancement: spend an unspent improvement (each level up earns one).
// The improvement being picked is added to the hunter right away (marked pending),
// so its choices are stored like any other and previewed live on the sheet.
import { computed, inject, onMounted, ref } from 'vue';
import { makeChoices, rulesOf } from '@/Hunter';
import { providePage, useHunter, useHunterState } from '@/HunterContext';
import {
    applyOneOffEffects, choiceSet, costOf, countOf, improvementBlocked, improvementOf,
    improvementRef,
    improvementLists, unspentImprovements,
} from '@/HunterState';
import ChooseRule from './ChooseRule.vue';
import MarkdownText from '../shared/MarkdownText.vue';

const emit = defineEmits(['done']);

const hunter = useHunter();
const state = useHunterState();
providePage('edit');
const bendRules = inject('bendRules', ref(false));
const dialog = ref(null);

onMounted(() => dialog.value.showModal());

// Level ups completed before the one this improvement is for (advanced: "after you have
// leveled up five times").
const levelsBefore = computed(() => {
    const h = hunter.value;
    return h.level - unspentImprovements(h);
});

// mythic improvements stay hidden until they unlock; bending the rules unlocks them all
const lists = computed(() => improvementLists(hunter.value, levelsBefore.value, state.value)
    .map((list) => ({ ...list, unlocked: list.unlocked || bendRules.value }))
    .filter(({ key, unlocked }) => unlocked || key !== 'mythic'));
// Improvements available to spend
const points = computed(() => unspentImprovements(hunter.value));
const blocked = (improvement) => improvementBlocked(
    hunter.value, improvement, state.value, points.value,
);

const pendingIndex = computed(() => hunter.value.improvements.findIndex((taken) => taken.pending));
const pending = computed(() => {
    const taken = hunter.value.improvements[pendingIndex.value];
    return taken ? improvementOf(hunter.value.playbook, taken)?.improvement : null;
});

const complete = computed(() => rulesOf(pending.value).every((rule, i) => {
    const set = choiceSet(hunter.value.improvements[pendingIndex.value], pending.value, i);
    return (set?.chosen ?? []).length >= (rule.min ?? countOf(rule));
}));

const choose = (improvement) => {
    const cost = costOf(hunter.value.playbook, improvement.id);
    hunter.value.improvements.push({
        ref: improvementRef(hunter.value.playbook, improvement),
        ...(cost > 1 ? { cost } : {}),
        ...makeChoices(improvement),
        pending: true,
    });
};

const back = () => {
    hunter.value.improvements.splice(pendingIndex.value, 1);
};

const confirm = () => {
    const h = hunter.value;
    const improvement = pending.value;
    const index = pendingIndex.value;
    const { pending: _, ...taken } = h.improvements[index]; // eslint-disable-line no-unused-vars
    // nothing attached: just the reference
    h.improvements[index] = Object.keys(taken).length === 1 ? taken.ref : taken;
    applyOneOffEffects(h, improvement);
    close();
};

const cancel = () => {
    if (pendingIndex.value >= 0) {
        back();
    }
    close();
};

const close = () => {
    dialog.value.close();
    emit('done');
};
</script>

<style scoped>
.improvement-picker {
    max-width: 40em;
    max-height: 90vh;
    overflow-y: auto;
    background-color: var(--color-dialog-background, white);
    color: inherit;
}

ul {
    list-style: none;
    padding-left: 0;
}

li {
    margin: 0.25em 0;
}

button {
    margin: 0.5em 0.5em 0 0;
    cursor: pointer;
}

button.option {
    text-align: left;
    margin: 0;
}

.note {
    opacity: 0.7;
    font-size: 0.9em;
}
</style>
