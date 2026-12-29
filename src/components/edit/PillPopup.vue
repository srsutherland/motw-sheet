<template>
<span class="choice-pill">
    <button
        class="pill"
        :data-unmet="unmet || null"
        :title="labels.length ? 'Change' : 'Choose'"
        @click="open"
    >
        <template v-if="labels.length">
            <template v-for="(label, n) in labels" :key="n">
                <template v-if="n">, </template>
                <MarkdownText :text="label" inline />
            </template>
        </template>
        <template v-else>Choose…</template>
    </button>
    <dialog
        v-if="opened"
        ref="dialog"
        class="choice-dialog"
        @close="opened = false"
    >
        <p v-if="heading"><strong><MarkdownText :text="heading" inline /></strong></p>
        <slot />
        <button @click="dialog.close()">Done</button>
    </dialog>
</span>
</template>

<script setup>
// A button showing what was chosen (or "Choose…"); it opens the choices (the slot) in a popup.
import { nextTick, ref } from 'vue';
import MarkdownText from '../shared/MarkdownText.vue';

const props = defineProps({
    labels: { type: Array, required: true }, // what was chosen (markdown)
    unmet: Boolean, // not everything is chosen yet
    heading: String, // shown above the choices (markdown)
});

const dialog = ref(null);
// The popup (and its choices) exists only while open
const opened = ref(false);

const open = async () => {
    opened.value = true;
    await nextTick();
    dialog.value.showModal();
};
</script>

<style scoped>
.pill {
    max-width: 100%;
    margin: 0.15em 0;
    padding: 0.15em 0.75em;
    border: 1px solid var(--color-button-border);
    border-radius: 1em;
    background-color: var(--color-button-background);
    color: inherit;
    text-align: left;
    cursor: pointer;
}

.pill[data-unmet] {
    border-color: var(--color-warning, darkorange);
    color: var(--color-warning, darkorange);
}

.choice-dialog {
    max-width: 40em;
    max-height: 90vh;
    overflow-y: auto;
    background-color: var(--color-dialog-background, white);
    color: inherit;
}

.choice-dialog > button {
    margin-top: 0.5em;
    cursor: pointer;
}
</style>
