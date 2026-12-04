<template>
<div class="basic-move-text">
    <strong class="name">{{ move.name }}</strong>
    <MarkdownText :text="move.description" />
    <MoveDetails :details="move.details" />
    <!-- shown either way, greyed out until the hunter has it advanced -->
    <div v-if="move.advanced" class="advanced" :class="{ inactive: !isAdvanced }">
        <em>Advanced{{ isAdvanced ? '' : ' (not yet)' }}:</em>
        <MarkdownText :text="advanced.description" />
        <MoveDetails :details="advanced.details" />
    </div>
</div>
</template>

<script setup>
// A basic move's full text, for popups (wikilinks, the ratings table).
import { computed, provide } from 'vue';
import { useHunterState } from '@/HunterContext';
import { pathOf } from '@/PlaybookData';
import MarkdownText from './MarkdownText.vue';
import MoveDetails from './MoveDetails.vue';

const props = defineProps({
    move: { type: Object, required: true },
});

const state = useHunterState();

// wikilinks in a popup don't open another one
provide('inPopup', true);

const isAdvanced = computed(() => state.value?.advanced.has(pathOf(props.move)) ?? false);

// `advanced`: paragraphs, or { description, details }
const advanced = computed(() => {
    const value = props.move.advanced;
    return typeof value === 'object' && !Array.isArray(value) ? value : { description: value };
});
</script>

<style scoped>
.name {
    display: block;
    margin-bottom: 0.25em;
}

.advanced {
    margin-top: 0.5em;
    padding-top: 0.25em;
    border-top: 1px solid var(--color-button-border);
}

.advanced.inactive {
    opacity: 0.5;
}
</style>
