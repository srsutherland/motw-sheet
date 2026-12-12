<template>
<dialog ref="dialog" class="boon-picker" @cancel.prevent="cancel">
    <h2>Add a boon</h2>

    <template v-if="pendingIndex < 0">
        <section v-for="section in sections" :key="section.name">
            <h3>{{ section.name }}</h3>
            <p v-if="!section.groups.length" class="note">None yet.</p>
            <div v-for="group in section.groups" :key="group.name ?? ''">
                <p v-if="group.name" class="group-name">{{ group.name }}</p>
                <ul>
                    <li v-for="boon in group.boons" :key="boon.id ?? boon.name">
                        <button
                            class="option"
                            :disabled="!!blocked(boon)"
                            @click="section.copied ? addCopy(boon) : choose(boon)"
                        >
                            <strong>{{ boon.name }}</strong>:
                            <MarkdownText :text="boon.description" inline />
                        </button>
                        <span v-if="blocked(boon)" class="note">({{ blocked(boon) }})</span>
                    </li>
                </ul>
            </div>
        </section>
        <section class="custom">
            <h3>Custom JSON</h3>
            <p class="note">
                A boon in the playbook format: name, description, and grant / choose / effects /
                usermods.
                References are to your own playbook (<code>@moves</code>) or another's
                (<code>@the_divine.starting_gear</code>).
            </p>
            <textarea
                v-model="customText"
                rows="8"
                aria-label="Custom boon JSON"
                :placeholder="CUSTOM_EXAMPLE"
            ></textarea>
            <ul v-if="customErrors.length" class="errors">
                <li v-for="error in customErrors" :key="error">{{ error }}</li>
            </ul>
            <button :disabled="!customText.trim()" @click="addCustom">Add custom boon</button>
        </section>
        <button @click="cancel">Cancel</button>
    </template>

    <template v-else>
        <p>
            <strong>{{ pending.name }}</strong>:
            <MarkdownText :text="pending.description" inline />
        </p>
        <ChooseRule
            v-for="(rule, i) in rulesOf(pending)"
            :key="i"
            :rule="rule"
            :self="pending"
            :set="choiceSet(hunter.boons[pendingIndex], pending, i)"
        />
        <UsermodChoices :boon="pending" :taken="hunter.boons[pendingIndex]" />
        <button @click="confirm">Take it</button>
        <button @click="back">Back</button>
    </template>
</dialog>
</template>

<script setup>
// Adding a boon: one another playbook gives other hunters, homebrew, or one written in as JSON.
// Like the Advancement dialog, a boon with choices is added right away (marked pending), so
// its choices are stored like any other and previewed live on the sheet.
import { computed, onMounted, ref, toRaw } from 'vue';
import { makeChoices, rulesOf } from '@/Hunter';
import { providePage, useHunter } from '@/HunterContext';
import {
    boonOf, choiceSet, makeUsermodRecords, refOf, takenBoons,
} from '@/HunterState';
import { pathOf } from '@/PlaybookData';
import { homebrew, playbooks } from '@/Playbooks';
import { readCustomBoon } from '@/Validate';
import ChooseRule from './ChooseRule.vue';
import MarkdownText from '../shared/MarkdownText.vue';
import UsermodChoices from './UsermodChoices.vue';

const emit = defineEmits(['done']);

const hunter = useHunter();
providePage('edit');
const dialog = ref(null);

onMounted(() => dialog.value.showModal());

const CUSTOM_EXAMPLE = JSON.stringify({
    name: "Keeper's gift",
    description: 'Pick a weapon from the Divine.',
    choose: { from: '@the_divine.starting_gear', verb: 'pick', count: 1 },
}, null, 2);

// Boons on offer: from every other playbook (referred to), then homebrew (copied in full)
const sections = computed(() => [
    {
        name: 'From other hunters',
        groups: playbooks
            .filter((pb) => pb.id !== hunter.value.playbook.id && pb.boons?.options.length)
            .map((pb) => ({
                name: `${pb.emoji ?? ''} ${pb.name}`.trim(),
                boons: pb.boons.options,
            })),
    },
    { name: 'Homebrew', copied: true, groups: [{ name: null, boons: homebrew.options }] },
]);

/**
 * Why a boon can't be added: one with nothing to choose, already taken, would add nothing.
 * @param {object} boon - its definition
 * @returns {string|null} the reason, or null if it can be added
 */
const blocked = (boon) => {
    if (rulesOf(boon).length) {
        return null;
    }
    const taken = takenBoons(hunter.value)
        .map((record) => boonOf(hunter.value.playbook, record))
        .some((had) => had === boon || (boon.id && had?.id === boon.id));
    return taken ? 'already have' : null;
};

const pendingIndex = computed(() => hunter.value.boons.findIndex((taken) => taken?.pending));
const pending = computed(() => boonOf(hunter.value.playbook,
                                      hunter.value.boons[pendingIndex.value]));

/**
 * Add another playbook's boon, by reference.
 * @param {object} boon - a boon from a playbook
 * @returns {void}
 */
const choose = (boon) => add({ ref: `@${pathOf(boon)}` }, boon);

/**
 * Add a boon stored in full (homebrew, custom JSON).
 * @param {object} boon - its definition
 * @returns {void}
 */
const addCopy = (boon) => {
    const copy = structuredClone(toRaw(boon));
    add({ boon: copy }, copy);
};

/**
 * Add a boon's record, pending if it has choices to make or usermods to show.
 * @param {object} record - { ref } or { boon }
 * @param {object} boon - its definition
 * @returns {void}
 */
const add = (record, boon) => {
    const usermods = boon.usermods?.length ? makeUsermodRecords(hunter.value.playbook, boon) : null;
    if (!rulesOf(boon).length && !usermods) {
        hunter.value.boons.push(record.ref ?? record);
        close();
        return;
    }
    hunter.value.boons.push({
        ...record, ...makeChoices(boon), ...(usermods && { usermods }), pending: true,
    });
};

const customText = ref('');
const customErrors = ref([]);

const addCustom = async () => {
    const { boon, errors } = await readCustomBoon(customText.value, hunter.value.playbook);
    customErrors.value = errors;
    if (boon) {
        addCopy(boon);
    }
};

const back = () => {
    hunter.value.boons.splice(pendingIndex.value, 1);
};

const confirm = () => {
    const h = hunter.value;
    // eslint-disable-next-line no-unused-vars
    const { pending: _, ...taken } = h.boons[pendingIndex.value];
    // nothing attached: just the reference
    h.boons[pendingIndex.value] = Object.keys(taken).length === 1 && taken.ref
        ? refOf(taken)
        : taken;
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
.boon-picker {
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

.group-name {
    margin: 0.5em 0 0;
    font-weight: bold;
}

textarea {
    width: 100%;
    font-family: monospace;
}

.errors {
    color: var(--color-warning, darkorange);
}

.note {
    opacity: 0.7;
    font-size: 0.9em;
}
</style>
