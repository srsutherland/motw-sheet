<template>
<h1 class="hunter-name">
    {{ hunter.toString() }}
    <IconButton :icon="faPen" title="Edit" @click="$emit('change-view', 'edit', hunter)" />
    <IconButton :icon="faDownload" title="Export to file" @click="exportHunter(hunter)" />
</h1>
<p v-if="hunter.pronouns || look" class="subtitle">
    <span v-if="hunter.pronouns">({{ hunter.pronouns }})</span>
    {{ look }}
</p>
<ViewRatings />
<ViewLuckTrack />
<ViewHarmTrack />
<ViewExperienceTrack />
<ViewGear />
<ViewFeature v-for="feature in features('pre_moves')" :key="feature.path" :feature="feature" />
<section class="view-moves">
    <h2>Moves</h2>
    <ul>
        <li v-for="move in state.moves" :key="move.path">
            <Move :move="move.node" :path="move.path" />
        </li>
    </ul>
</section>
<ViewFeature v-for="feature in features('post_moves')" :key="feature.path" :feature="feature" />
<ViewHistory />
<ViewImprovements />
<ViewBoons />
</template>

<script setup>
import { computed } from 'vue';
import { faDownload, faPen } from '@fortawesome/free-solid-svg-icons';
import { providePage, useHunter, useHunterState } from '@/HunterContext';
import ViewRatings from './view/ViewRatings.vue';
import ViewHarmTrack from './view/ViewHarmTrack.vue';
import ViewLuckTrack from './view/ViewLuckTrack.vue';
import ViewExperienceTrack from './view/ViewExperienceTrack.vue';
import ViewFeature from './view/ViewFeature.vue';
import ViewGear from './view/ViewGear.vue';
import ViewHistory from './view/ViewHistory.vue';
import ViewImprovements from './view/ViewImprovements.vue';
import ViewBoons from './view/ViewBoons.vue';
import Move from './view/Move.vue';
import IconButton from './shared/IconButton.vue';
import { exportHunter } from '@/Storage';

const hunter = useHunter();
const state = useHunterState();
providePage('view');

const features = (area) => state.value.features.filter((feature) => feature.area === area);

// "rumpled clothes, weary eyes"
const look = computed(() => hunter.value.playbook.look.options
    .filter((trait) => hunter.value.look[trait.id])
    .map((trait) => trait.format.replace('___', hunter.value.look[trait.id]))
    .join(', '));
</script>

<style scoped>
.hunter-name {
    font-family: 'ThirdMan', 'sans-serif';
    letter-spacing: 0.1em;
    font-variant: small-caps;
    font-weight: normal;
}
</style>
