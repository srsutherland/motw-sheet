<template>
<span
    v-if="inline"
    v-bind="$attrs"
    class="md"
    :class="{ 'in-popup': inPopup }"
    v-html="renderInline(text, state?.ratings, blanks)"
    @mouseover="hover"
    @mouseleave="hovered = null"
    @click="pin"
></span>
<div
    v-else
    v-bind="$attrs"
    class="md"
    :class="{ 'in-popup': inPopup }"
    v-html="render(text, state?.ratings, blanks)"
    @mouseover="hover"
    @mouseleave="hovered = null"
    @click="pin"
></div>
<!-- a basic move's popup, placed inside its wikilink (so hovering the popup keeps it open) -->
<Teleport v-if="active" :to="active.el">
    <PopupBox
        class="term-popup"
        :pinned="pinned?.el === active.el"
        @pin="pinned = active"
        @close="close"
    >
        <BasicMoveText :move="active.move" />
    </PopupBox>
</Teleport>
</template>

<script setup>
// Playbook text (Markdown.js). Wikilinks to basic moves show the move on hover, and stay
// open when clicked (touch screens have no hover), like HoverPopup.
import { computed, inject, ref, watch } from 'vue';
import { render, renderInline } from '@/Markdown';
import { useHunterState } from '@/HunterContext';
import { blanksFor } from '@/HunterState';
import { basicMoveNamed } from '@/PlaybookData';
import BasicMoveText from './BasicMoveText.vue';
import PopupBox from './PopupBox.vue';

defineOptions({ inheritAttrs: false }); // attributes go on the text, not the popup

const props = defineProps({
    text: [String, Array], // paragraphs: a string or an array of them
    inline: Boolean,
    node: Object, // the object the text belongs to: its picks fill the text's blanks ($___)
});

// the hunter's ratings color basic move names and "+Rating"
const state = useHunterState();

const blanks = computed(() => (props.node && state.value
    ? blanksFor(state.value, props.node)
    : []));

// inside a popup, wikilinks are only colored
const inPopup = inject('inPopup', false);

const hovered = ref(null); // { el, move }
const pinned = ref(null);
const active = computed(() => hovered.value ?? pinned.value);

/**
 * The wikilink an event happened on, with the basic move it names.
 * @param {Event} event - a mouse event inside this text
 * @returns {{ el: HTMLElement, move: object } | null} null outside a wikilink to a basic move
 */
const termAt = (event) => {
    const el = event.target.closest?.('.term');
    const move = el && basicMoveNamed(el.dataset.term);
    return move ? { el, move } : null;
};

/**
 * Show the popup of the hovered wikilink (staying open over the popup itself).
 * @param {MouseEvent} event - mouseover
 * @returns {void}
 */
const hover = (event) => {
    if (inPopup || event.target.closest('.term-popup')) {
        return;
    }
    const term = termAt(event);
    // (closing a popup under the pointer sends its wikilink a mouseover from anywhere)
    if (term && !term.el.contains(document.elementFromPoint(event.clientX, event.clientY))) {
        return;
    }
    if (term?.el !== hovered.value?.el) {
        hovered.value = term;
    }
};

/**
 * Pin or unpin a wikilink's popup (clicks inside the popup are its own).
 * @param {MouseEvent} event - click
 * @returns {void}
 */
const pin = (event) => {
    if (inPopup || event.target.closest('.term-popup')) {
        return;
    }
    const term = termAt(event);
    if (term) {
        pinned.value = pinned.value?.el === term.el ? null : term;
    }
};

const close = () => {
    hovered.value = null;
    pinned.value = null;
};

// new text, new elements: the old ones are gone
watch(() => props.text, close);
</script>

<style scoped>
.md :deep(p) {
    margin: 0 0 0.5em;
}

.md :deep(p:last-child) {
    margin-bottom: 0;
}

.md :deep(.term) {
    position: relative;
    text-decoration: underline dotted;
    text-decoration-color: color-mix(in srgb, currentColor 50%, transparent);
    cursor: help;
}

/* a filled blank */
.md :deep(.blank) {
    text-decoration: underline;
    text-underline-offset: 2px;
}

/* wikilinks in a popup are only colored */
.md.in-popup :deep(.term) {
    text-decoration: none;
    cursor: auto;
}
</style>
