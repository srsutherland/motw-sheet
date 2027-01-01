<template>
<span class="popup-anchor" @mouseenter="hovering = true" @mouseleave="hovering = false">
    <button
        type="button"
        class="popup-trigger"
        :class="{ plain }"
        :aria-expanded="open"
        @click="pinned = !pinned"
    >
        <slot name="trigger"></slot>
    </button>
    <PopupBox v-if="open" :pinned="pinned" @pin="pinned = true" @close="close">
        <slot></slot>
    </PopupBox>
</span>
</template>

<script setup>
// A popup that shows on hover, and stays open when clicked (touch screens have no hover).
import { computed, ref } from 'vue';
import PopupBox from './PopupBox.vue';

const props = defineProps({
    plain: Boolean, // no underline on the trigger
});

const hovering = ref(false);
const pinned = ref(false);
const open = computed(() => hovering.value || pinned.value);

const close = () => {
    hovering.value = false;
    pinned.value = false;
};
</script>

<style scoped>
.popup-anchor {
    position: relative;
    display: inline-block;
}

.popup-trigger {
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    cursor: help;
    text-decoration: underline dotted;
}

.popup-trigger.plain {
    text-decoration: none;
}
</style>
