<template>
<span ref="box" class="popup" role="tooltip" @click="pinned || $emit('pin')">
    <slot></slot>
    <button
        v-if="pinned"
        type="button"
        class="close"
        title="Close"
        @click.stop="$emit('close')"
    >
        <FontAwesomeIcon :icon="faXmark" />
    </button>
    <span v-else class="hint">(click to pin)</span>
</span>
</template>

<script setup>
// The box of a hover popup. Goes inside the element it belongs to (its trigger, or around it).
// Pinned: has a close button, and a click outside that element closes it too.
import {
    onBeforeUnmount, onMounted, onUpdated, ref,
} from 'vue';
import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';

const props = defineProps({
    pinned: Boolean,
});
const emit = defineEmits(['pin', 'close']);

const box = ref(null);

const EDGE = 16; // px kept clear beside the box (its close button sticks out)

/**
 * Shift the box left if it would run off the right of the page (phones).
 * @returns {void}
 */
const place = () => {
    const { style } = box.value;
    style.left = '';
    const over = box.value.getBoundingClientRect().right + EDGE
        - document.documentElement.clientWidth;
    if (over > 0) {
        style.left = `${-over}px`;
    }
};

onMounted(place);
onUpdated(place);

/**
 * Close a pinned popup when something else is clicked.
 * @param {PointerEvent} event - pointerup, anywhere on the page
 * @returns {void}
 */
const onPointerUp = (event) => {
    if (props.pinned && !box.value.parentElement.contains(event.target)) {
        emit('close');
    }
};

// pointerup: iOS has no click events on plain text, and scrolling by touch doesn't send one
onMounted(() => document.addEventListener('pointerup', onPointerUp, true));
onBeforeUnmount(() => document.removeEventListener('pointerup', onPointerUp, true));
</script>

<style scoped>
.popup {
    position: absolute;
    z-index: 10;
    top: 100%;
    left: 0;
    width: 25em;
    max-width: 80vw;
    padding: 0.5em 0.75em;
    border: 1px solid var(--color-button-border);
    border-radius: 5px;
    background-color: var(--color-dialog-background);
    color: var(--color-text);
    font-weight: normal;
    font-style: normal;
    text-align: left;
    text-transform: none;
    cursor: auto;
}

/* on the top border */
.hint {
    position: absolute;
    top: 0;
    right: 0.75em;
    transform: translateY(-50%);
    padding: 0 0.4em;
    border-radius: 3px;
    background-color: var(--color-dialog-background);
    color: gray;
    font-size: 0.75em;
    white-space: nowrap;
}

/* centered on the corner */
.close {
    position: absolute;
    top: 0;
    right: 0;
    transform: translate(50%, -50%);
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 1.5rem;
    height: 1.5rem;
    margin: 0;
    padding: 0;
    border: 1px solid var(--color-button-border);
    border-radius: 50%;
    background-color: var(--color-button-background);
    color: var(--color-text);
    font-size: 0.8rem;
    cursor: pointer;
}
</style>
