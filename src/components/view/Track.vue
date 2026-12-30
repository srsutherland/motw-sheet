<template>
<div class="track">
    <em v-if="start">{{ start }}</em>
    <TrackButton minus @click="change(-1)" />
    <span class="boxes">
        <template v-for="i in max" :key="i">
            <!-- (a vertical line: the free icons have none) -->
            <FontAwesomeIcon
                v-if="i === dividerAt"
                class="divider"
                :icon="faMinus"
                :rotation="90"
                width-auto
            />
            <TrackBox :filled="model >= i" />
        </template>
    </span>
    <TrackButton plus @click="change(1)" />
    <!-- right after the + button, e.g. Level Up -->
    <slot name="after-plus"></slot>
    <em v-if="end">{{ end }}</em>
</div>
</template>

<script setup>
// A row of boxes with -/+ buttons, e.g. luck, harm, experience.
// Knows nothing about hunters; the wrapper component supplies the value and any rules.
// Pressing - when empty emits `below-min` (experience uses it to level down).
import { faMinus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import TrackBox from './TrackBox.vue';
import TrackButton from './TrackButton.vue';

const model = defineModel({ type: Number, required: true });

const props = defineProps({
    max: { type: Number, required: true },
    start: String,      // label before the boxes
    end: String,        // label after the boxes
    dividerAt: Number,  // draw a divider before this box
});

const emit = defineEmits(['below-min']);

const change = (amount) => {
    if (amount < 0 && model.value <= 0) {
        emit('below-min');
        return;
    }
    model.value = Math.min(Math.max(model.value + amount, 0), props.max);
};
</script>

<style scoped>
/* centered on the boxes (as inline text, the buttons sit too low) */
.track {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 0.05em;
}

.boxes {
    display: inline-flex;
    align-items: center;
}

/* (its box is as wide as the line is long) */
.divider {
    margin: 0 -0.25em;
}
</style>
