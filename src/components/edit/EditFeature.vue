<template>
<fieldset class="feature">
    <legend>{{ feature.node.name }}</legend>
    <MarkdownText :text="shown(feature.node, 'description')" />
    <!-- ("Pick three of the options below...": for its own playbook) -->
    <p v-if="feature.source === 'playbook' && shown(feature.node, 'heading')">
        <MarkdownText :text="shown(feature.node, 'heading')" inline />
    </p>
    <GettingStartedChoices :from="feature.path" />
    <!-- a feature gained from another playbook: its choices are on the improvement -->
    <ul v-if="feature.source !== 'playbook'">
        <li v-for="pick in picksUnder(state, feature.path)" :key="pick.path ?? pick.text">
            {{ labelOf(pick) }}
        </li>
    </ul>
    <MoveDetails :details="shown(feature.node, 'details')" />
</fieldset>
</template>

<script setup>
import { useHunterState, usePageText } from '@/HunterContext';
import { labelOf, picksUnder } from '@/HunterState';
import MarkdownText from '../shared/MarkdownText.vue';
import MoveDetails from '../shared/MoveDetails.vue';
import GettingStartedChoices from './GettingStartedChoices.vue';

const props = defineProps({
    feature: { type: Object, required: true }, // from hunterState().features
});

const state = useHunterState();
const shown = usePageText();
</script>

