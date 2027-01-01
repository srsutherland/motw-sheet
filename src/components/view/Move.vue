<template>
<div class="view-move">
    <span class="name move-name">{{ move?.name }}: </span>
    <MarkdownText
        :text="shown(move, 'description')"
        :node="move"
        inline
    />
    <MoveDetails :details="shown(move, 'details')" />
    <!-- the move's own choices: Practitioner's effects, crossed-off Tools and Techniques... -->
    <template v-for="{ rule, i } in shownRules" :key="i">
        <!-- a rule picking from one of the move's sub-lists (Mobility's good things) -->
        <span v-if="subListOf(rule)?.name" class="name sub-list-name">
            {{ headingOf(subListOf(rule).name) }}
        </span>
        <ul class="choices">
            <template v-if="verbOf(rule) === 'cross'">
                <li
                    v-for="entry in optionsOf(rule.from, hunter.playbook, move)"
                    :key="entry.key"
                    :class="{ crossed: crossed.has(entry.path) }"
                >
                    <strong>{{ entry.node.name }}</strong>:
                    <MarkdownText :text="shown(entry.node, 'description')" inline />
                </li>
            </template>
            <template v-else>
                <li v-for="pick in picksFor(rule)" :key="pick.path ?? pick.text">
                    <strong v-if="pick.node?.name">{{ pick.node.name }}</strong>
                    <span v-if="pick.node?.name && pick.node?.description">: </span>
                    <MarkdownText
                        v-if="pick.node"
                        :text="shown(pick.node, 'description')"
                        :node="pick.node"
                        inline
                    />
                    <MarkdownText v-else-if="pick.literal" :text="pick.text" inline />
                    <span v-else>{{ pick.text }}</span>
                    <span v-if="pick.node?.tags?.length" class="tags">
                        ({{ pick.node.tags.join(' ') }})
                    </span>
                    <!-- its own choice (Deal with the Devil's skill) -->
                    <span v-if="innerOf(pick).length"> ({{ innerOf(pick).join(', ') }})</span>
                </li>
                <li v-if="!picksFor(rule).length"><em>Nothing chosen yet.</em></li>
            </template>
        </ul>
    </template>
</div>
</template>

<script setup>
import { computed, toRaw } from 'vue';
import { rulesOf } from '@/Hunter';
import { useHunter, useHunterState, usePageText } from '@/HunterContext';
import {
    crossedUnder, headingOf, labelOf, picksNotInText, picksUnder, verbOf,
} from '@/HunterState';
import { lookup, optionsOf, pathOf, refPath } from '@/PlaybookData';
import MarkdownText from '../shared/MarkdownText.vue';
import MoveDetails from '../shared/MoveDetails.vue';

const props = defineProps({
    move: Object,
    path: String,
});

const hunter = useHunter();
const state = useHunterState();
const shown = usePageText();

// What was picked in the move, and what was picked for those picks themselves
const allPicks = computed(() => picksUnder(state.value, props.path));
const isOwn = (pick) => allPicks.value.some((other) => other.node
    && toRaw(other.node) === pick.self);
const picks = computed(() => allPicks.value.filter((pick) => !isOwn(pick)));

/**
 * What was picked for a pick with its own choice, unless its text shows it (in a blank).
 * @param {object} pick - one of `picks`
 * @returns {string[]}
 */
const innerOf = (pick) => (pick.node
    ? picksNotInText(state.value.picks.filter((p) => p.self === toRaw(pick.node)), pick.node,
                     shown(pick.node, 'description')).map(labelOf)
    : []);

// The move's rules, without those whose picks fill a blank in its text
const shownRules = computed(() => {
    const move = toRaw(props.move);
    const own = allPicks.value.filter((p) => p.self === move);
    const beside = picksNotInText(own, move, shown(move, 'description'));
    const filled = new Set(own.filter((p) => !beside.includes(p)).map((p) => p.rule));
    return rulesOf(move).map((rule, i) => ({ rule, i })).filter(({ i }) => !filled.has(i));
});

/**
 * The sub-list of this move that a rule picks from (Mobility's good and bad things).
 * @param {object} rule - one of the move's `choose` rules
 * @returns {object | null} the sub-list, or null if the rule picks from elsewhere
 */
const subListOf = (rule) => {
    const container = refPath(rule.from, hunter.value.playbook, props.move);
    return container.startsWith(`${props.path}.`) ? lookup(container, hunter.value.playbook) : null;
};

/**
 * The picks a rule made: with several rules, only those from its own sub-list.
 * @param {object} rule - one of the move's `choose` rules
 * @returns {object[]} picks (HunterState.js: hunterState)
 */
const picksFor = (rule) => {
    const subList = subListOf(rule);
    if (!subList) {
        return picks.value;
    }
    return picksUnder(state.value, pathOf(subList, hunter.value.playbook));
};
const crossed = computed(() => crossedUnder(state.value, props.path));
</script>

<style scoped>
.view-move {
    margin-bottom: 1em;
    max-width: 40em;
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
}

.move-name {
    font-weight: bold;
}

.choices {
    margin: 0.25em 0;
}

.sub-list-name {
    display: block;
    font-style: italic;
}

.crossed {
    text-decoration: line-through;
    opacity: 0.6;
}
</style>
