<template>
<section class="styles-page">
    <h1>Styles</h1>
    <p>Rating colors in context, light and dark. Hover a basic move for its popup.</p>
    <div class="panels">
        <template v-for="hunter in STUBS" :key="hunter.name">
            <StylesPanel
                v-for="scheme in ['light', 'dark']"
                :key="scheme"
                :hunter="hunter"
                :scheme="scheme"
            />
        </template>
    </div>
</section>
</template>

<script setup>
// A preview of the sheet's styles: stub hunters, shown through the sheet's own components.
import StylesPanel from './StylesPanel.vue';

const props = defineProps({});
const emit = defineEmits(['change-view']);

// Rated text as playbooks write it: a basic move for each rating, and "+Rating"
const ROLLS = {
    id: 'rolls',
    name: 'Rolls',
    details: [
        'Roll +Charm when you [[manipulate someone]].',
        'Roll +Cool when you [[act under pressure]].',
        'Roll +Sharp when you [[investigate a mystery]].',
        'Roll +Tough when you [[kick some ass]].',
        'Roll +Weird when you [[use magic]].',
    ],
};

/**
 * A stub hunter: only what the previewed components read.
 * @param {string} name - shown above its panels
 * @param {object} ratings_base - { charm: -2, cool: -1, ... }
 * @returns {object} the stub
 */
const stub = (name, ratings_base) => ({
    name,
    playbook: { id: 'styles', post_moves: [ROLLS] },
    ratings_base,
    improvements: [],
});

// every value from -2 to +4, and one past each end
const STUBS = [
    stub('-2 to +2', { charm: -2, cool: -1, sharp: 0, tough: 1, weird: 2 }),
    stub('+3, +4; out of range (+5, -3)', { charm: 3, cool: 4, sharp: 5, tough: -3, weird: 0 }),
];
</script>

<style scoped>
.panels {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1em;
}
</style>
