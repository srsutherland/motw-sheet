<template>
<section class="view-feature">
    <h2>{{ feature.node.name }}</h2>
    <MarkdownText :text="shown(feature.node, 'description')" class="description" />
    <MoveDetails :details="shown(feature.node, 'details')" />
    <p v-if="!chosenGroups.length" class="none"><em>Nothing chosen yet.</em></p>
    <div v-for="group in chosenGroups" :key="group.key">
        <span v-if="group.name" class="name group-name">{{ headingOf(group.name) }}</span>
        <ul>
            <li v-for="item in group.items" :key="item.key" :class="{ crossed: item.crossed }">
                <template v-if="item.node">
                    <strong v-if="item.node.name">{{ item.node.name }}</strong>
                    <span v-if="item.node.name && shown(item.node, 'description')">: </span>
                    <MarkdownText
                        :text="shown(item.node, 'description')"
                        :node="item.node"
                        inline
                    />
                    <span v-if="item.node.tags?.length && !item.node.description" class="tags">
                        ({{ item.node.tags.join(' ') }})
                    </span>
                    <!-- its own choice (Pure Drive's emotion) -->
                    <span v-if="item.inner.length"> ({{ item.inner.join(', ') }})</span>
                </template>
                <!-- a plain-string option is playbook text; free text is shown as written -->
                <MarkdownText v-else-if="item.literal" :text="item.text" inline />
                <span v-else>{{ item.text }}</span>
                <MoveDetails :details="shown(item.node, 'details')" />
                <!-- what's attached to it (the extras on a base) -->
                <ul v-if="item.attached?.length" class="attached">
                    <li v-for="extra in item.attached" :key="extra.path">
                        {{ shown(extra.node, 'name') }}
                        <span v-if="extra.inner.length"> ({{ extra.inner.join(', ') }})</span>
                    </li>
                </ul>
            </li>
        </ul>
    </div>
</section>
</template>

<script setup>
// A playbook feature (Combat Magic, Haven, Curse...) and what the hunter chose from it.
import { computed } from 'vue';
import { useHunter, useHunterState, usePageText } from '@/HunterContext';
import {
    attachedTo, crossedUnder, headingOf, labelOf, picksNotInText, picksUnder,
} from '@/HunterState';
import { optionsOf, pathOf } from '@/PlaybookData';
import MarkdownText from '../shared/MarkdownText.vue';
import MoveDetails from '../shared/MoveDetails.vue';

const props = defineProps({
    feature: { type: Object, required: true }, // from hunterState().features
});

const hunter = useHunter();
const state = useHunterState();
const shown = usePageText();

// Chosen options, in the playbook's order, grouped by sub-list (Bases, Effects); free text
// at the end of its sub-list
const chosenGroups = computed(() => {
    const playbook = hunter.value.playbook;
    const path = props.feature.path;
    const picks = picksUnder(state.value, path);
    const crossed = crossedUnder(state.value, path);
    const attached = new Set(state.value.attached.map((a) => a.by));
    // free text; plain-string options are matched to their sub-list below
    const texts = picks.filter((p) => !p.path);
    const groups = [];
    // what was chosen inside a picked option (Pure Drive's emotion, an extra's range)
    const innerOf = (at) => picksUnder(state.value, at);
    const groupFor = (node) => {
        const key = node ? pathOf(node, playbook) : path;
        let group = groups.find((g) => g.key === key);
        if (!group) {
            group = { key, name: node?.name, items: [] };
            groups.push(group);
        }
        return group;
    };
    for (const entry of optionsOf(`@${path}`, playbook)) {
        if (attached.has(entry.path)) {
            // shown on what it's attached to
            continue;
        }
        if (entry.node && (crossed.has(entry.path) || picks.some((p) => p.path === entry.path))) {
            const extras = attachedTo(state.value, entry.path)
                .map((extra) => ({ ...extra, inner: innerOf(extra.path).map(labelOf) }));
            groupFor(entry.group).items.push({
                ...entry,
                crossed: crossed.has(entry.path),
                // (what fills a blank in its text is shown there)
                inner: picksNotInText(innerOf(entry.path), entry.node,
                                      shown(entry.node, 'description')).map(labelOf),
                attached: extras,
            });
        } else if (entry.literal) {
            // "Add +1 harm to a base": in its own sub-list (Extras)
            const at = texts.findIndex((p) => p.literal && p.text === entry.text);
            if (at >= 0) {
                groupFor(entry.group).items.push({
                    key: entry.key, text: entry.text, literal: true,
                });
                texts.splice(at, 1);
            }
        } else if (entry.textbox) {
            // free text lands at the end of its sub-list
            groupFor(entry.group);
        }
    }
    for (const [i, pick] of texts.entries()) {
        const group = groups.find((g) => g.key === pick.container) ?? groupFor(null);
        group.items.push({ key: `text${i}`, text: pick.text });
    }
    // keep the order of the sub-lists, but drop those with nothing chosen
    return groups.filter((g) => g.items.length);
});
</script>

<style scoped>
.view-feature {
    max-width: 40em;
}

.view-feature h2 {
    margin-bottom: 0.25em;
}

.group-name {
    font-weight: bold;
}

ul {
    margin: 0.25em 0;
}

.crossed {
    text-decoration: line-through;
    opacity: 0.6;
}
</style>
