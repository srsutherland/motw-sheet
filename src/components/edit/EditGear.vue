<template>
<section id="gear">
    <fieldset>
        <legend>Starting Gear</legend>
        <!-- replaced whole by a boon (another playbook's starting gear) -->
        <p v-if="replacedWith" class="note">
            Replaced with {{ replacedWith }}'s starting gear, by a boon (below, under Boons).
        </p>
        <template v-else>
            <MarkdownText :text="startingGear?.description" />
            <GettingStartedChoices :from="`${hunter.playbook.id}.starting_gear`" />
        </template>
    </fieldset>
    <fieldset>
        <legend>Other Gear</legend>
        <ul class="plain">
            <li v-for="(item, i) in hunter.extra_gear" :key="i">
                <input v-model="item.name" placeholder="name" />
                <input
                    :value="item.tags.join(' ')"
                    placeholder="tags, e.g. 1-harm close"
                    @change="item.tags = parseTags($event.target.value)"
                />
                <button class="small" title="Remove" @click="hunter.extra_gear.splice(i, 1)">
                    ✕
                </button>
            </li>
        </ul>
        <button class="small" @click="hunter.extra_gear.push({ name: '', tags: [] })">
            Add gear
        </button>
    </fieldset>
</section>
</template>

<script setup>
// Starting gear (picked from the playbook), then gear added during play
import { computed } from 'vue';
import { useHunter, useHunterState } from '@/HunterContext';
import { files } from '@/Playbooks';
import { parseTags } from '@/Tags';
import MarkdownText from '../shared/MarkdownText.vue';
import GettingStartedChoices from './GettingStartedChoices.vue';

const hunter = useHunter();
const state = useHunterState();

const startingGear = computed(() => hunter.value.playbook.starting_gear);

// The playbook whose starting gear replaced this one's, if any ("The Divine")
const replacedWith = computed(() => {
    const target = `${hunter.value.playbook.id}.starting_gear`;
    const replaced = state.value.replaced.findLast((r) => r.target === target);
    return replaced && (files.get(replaced.list.split('.')[0])?.name ?? replaced.list);
});
</script>

<style scoped>
ul.plain {
    list-style: none;
    padding-left: 0;
}

.note {
    font-style: italic;
}
</style>
