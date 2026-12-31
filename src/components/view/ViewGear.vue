<template>
<section class="view-gear">
    <span class="heading">Gear</span>:
    <div class="indent">
        <ul>
            <li v-for="(gear, i) in allGear" :key="i">
                <span>{{ gear.name }}</span>
                <span v-if="shown(gear, 'description')">: </span>
                <MarkdownText :text="shown(gear, 'description')" :node="gear" inline />
                <span v-if="gear.tags?.length" class="tags">
                    ({{ gear.tags.join(' ') }})
                </span>
            </li>
        </ul>
    </div>
</section>
</template>

<script setup>
import { computed } from 'vue';
import { useHunter, useHunterState, usePageText } from '@/HunterContext';
import MarkdownText from '../shared/MarkdownText.vue';

const hunter = useHunter();
const state = useHunterState();
const shown = usePageText();

// Starting gear, then gear added during play
const allGear = computed(() => [
    ...state.value.gear.map((item) => item.node),
    ...hunter.value.extra_gear,
]);
</script>

<style scoped>
.heading {
    font-weight: bold;
    /* all caps */
    text-transform: uppercase;
}

ul {
    margin: 0;
}
</style>
