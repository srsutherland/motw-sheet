<template>
<section v-if="taken.length" class="view-boons">
    <h2>Boons</h2>
    <ul>
        <li v-for="{ key, boon, chosen } in taken" :key="key">
            <strong>{{ boon.name }}</strong>
            <span v-if="chosen.length">: {{ chosen.join(', ') }}</span>
        </li>
    </ul>
</section>
</template>

<script setup>
// Boons taken, each with what was chosen for it ("Bonus gear from another playbook: Sniper
// rifle"),
// then what replaces what its usermods replace ("The Divine (Thunder hammer)")
import { computed } from 'vue';
import { useHunter } from '@/HunterContext';
import {
    boonOf, chosenFor, labelOf, replacementLabels, takenBoons,
} from '@/HunterState';

const hunter = useHunter();

const taken = computed(() => takenBoons(hunter.value)
    .map((record, key) => ({ key, record, boon: boonOf(hunter.value.playbook, record) }))
    .filter(({ boon }) => boon)
    .map((item) => ({
        ...item,
        chosen: [
            ...chosenFor(hunter.value.playbook, item.boon, item.record).map(labelOf),
            ...replacementLabels(hunter.value.playbook, item.boon, item.record),
        ],
    })));
</script>

<style scoped>
.view-boons {
    max-width: 40em;
}
</style>
