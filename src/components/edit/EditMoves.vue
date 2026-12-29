<template>
<section id="moves">
    <fieldset>
        <legend>Moves</legend>
        <MarkdownText :text="hunter.playbook.moves.description" />
        <GettingStartedChoices :from="`${hunter.playbook.id}.moves`" />
    </fieldset>
</section>
</template>

<script setup>
// The moves granted and picked in getting_started
import { useHunter } from '@/HunterContext';
import MarkdownText from '../shared/MarkdownText.vue';
import GettingStartedChoices from './GettingStartedChoices.vue';

const hunter = useHunter();
</script>
