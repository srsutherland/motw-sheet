<template>
<section id="look">
    <fieldset>
        <legend>Look</legend>
        <p v-if="hunter.playbook.look.heading">{{ hunter.playbook.look.heading }}</p>
        <div v-for="trait in hunter.playbook.look.options" :key="trait.id" class="look-list">
            <span class="format">{{ trait.format }}:</span>
            <label v-for="option in trait.options.filter((o) => o !== TEXTBOX)" :key="option">
                <input
                    type="radio"
                    :name="`look-${trait.id}`"
                    :value="option"
                    v-model="hunter.look[trait.id]"
                />
                {{ option }}
            </label>
            <label v-if="trait.options.includes(TEXTBOX)">
                <WriteIn
                    type="radio"
                    :name="`look-${trait.id}`"
                    :checked="isCustomLook(trait) || isWriting(trait)"
                    :text="isCustomLook(trait) ? hunter.look[trait.id] : ''"
                    :owner="hunter.look"
                    :id="trait.id"
                    @check="setCustomLook(trait, $event)"
                    @text="setCustomLook(trait, $event)"
                    @uncheck="clearCustomLook(trait)"
                />
            </label>
        </div>
    </fieldset>
</section>
</template>

<script setup>
import { reactive } from 'vue';
import { useHunter } from '@/HunterContext';
import { TEXTBOX } from '@/PlaybookData';
import WriteIn from './WriteIn.vue';

const hunter = useHunter();

const isCustomLook = (trait) => !!hunter.value.look[trait.id]
    && !trait.options.includes(hunter.value.look[trait.id]);

// "Write your own" picked, nothing written yet (a look is stored as its text alone)
const writing = reactive({});
const writingKey = (trait) => `${hunter.value.uid}.${trait.id}`;
const isWriting = (trait) => !!writing[writingKey(trait)] && !hunter.value.look[trait.id];

const setCustomLook = (trait, text) => {
    writing[writingKey(trait)] = !text;
    hunter.value.look[trait.id] = text;
};

const clearCustomLook = (trait) => {
    if (isCustomLook(trait) || isWriting(trait)) {
        hunter.value.look[trait.id] = '';
    }
    writing[writingKey(trait)] = false;
};
</script>

<style scoped>
.look-list {
    margin: 0.5em 0;
}

.look-list label {
    margin-right: 1em;
}

.format {
    opacity: 0.7;
    margin-right: 0.5em;
}

.textbox {
    width: 10em;
}
</style>
