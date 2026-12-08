<template>
<section class="styles-panel" :data-scheme="scheme">
    <h2>{{ hunter.name }} ({{ scheme }})</h2>
    <ViewRatings />
    <p class="ratings-line" v-html="ratingLineHtml(state.ratings)"></p>
    <section v-for="feature in state.features" :key="feature.path" class="view-feature">
        <h2>{{ feature.node.name }}</h2>
        <MoveDetails :details="feature.node.details" />
    </section>
</section>
</template>

<script setup>
// One stub hunter (StylesPage.vue), in one color scheme.
import { provideHunter, providePage } from '@/HunterContext';
import { ratingLineHtml } from '@/Format';
import ViewRatings from '../view/ViewRatings.vue';
import MoveDetails from '../shared/MoveDetails.vue';

const props = defineProps({
    hunter: { type: Object, required: true },
    scheme: { type: String, required: true }, // "light" or "dark"
});

const state = provideHunter(() => props.hunter);
providePage('view');
</script>

<style scoped>
.styles-panel {
    padding: 0.5em 1em;
    border: 1px solid var(--color-button-border);
    background-color: var(--color-background);
    color: var(--color-text);
}

.styles-panel[data-scheme="light"] {
    color-scheme: light;
}

.styles-panel[data-scheme="dark"] {
    color-scheme: dark;
}
</style>
