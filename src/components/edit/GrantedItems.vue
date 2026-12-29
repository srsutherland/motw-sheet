<template>
<div class="granted">
    <p class="status">You get {{ items.length === 1 ? 'this one' : 'these' }}:</p>
    <ul class="options">
        <li v-for="item in items" :key="item.path">
            <p v-if="item.replacedBy" class="note">
                {{ item.node.name }}: replaced by a boon: {{ item.replacedBy.name }}
            </p>
            <template v-else>
                <label>
                    <input type="checkbox" checked disabled />
                    <strong v-if="item.node.name">{{ item.node.name }}</strong>
                    <span v-if="item.node.name && shown(item.node, 'description')">: </span>
                    <MarkdownText
                        :text="shown(item.node, 'description')"
                        :node="item.node"
                        inline
                    />
                    <span v-if="item.node.tags?.length" class="tags">
                        ({{ item.node.tags.join(' ') }})
                    </span>
                </label>
                <MoveDetails :details="shown(item.node, 'details')" />
                <!-- its own choices (Tools and Techniques) -->
                <div v-if="item.node.choose" class="nested">
                    <ChooseRule
                        v-for="(rule, i) in rulesOf(item.node)"
                        :key="i"
                        :rule="rule"
                        :self="item.node"
                        :root="root"
                        :set="choiceSet(item.record, item.node, i)"
                    />
                </div>
            </template>
        </li>
    </ul>
</div>
</template>

<script setup>
// What a getting_started step grants: had already (checked), with any choices of its own
import { rulesOf } from '@/Hunter';
import { usePageText } from '@/HunterContext';
import { choiceSet } from '@/HunterState';
import ChooseRule from './ChooseRule.vue';
import MarkdownText from '../shared/MarkdownText.vue';
import MoveDetails from '../shared/MoveDetails.vue';

const props = defineProps({
    items: { type: Array, required: true }, // from grantsOf (HunterState.js), plus `replacedBy`
    root: Object, // the playbook their references are relative to (default: the hunter's)
});

const shown = usePageText();
</script>

<style scoped>
.status {
    margin: 0.25em 0;
    font-style: italic;
}

ul.options {
    list-style: none;
    padding-left: 0.5em;
    margin: 0.25em 0 1em;
}

li {
    margin: 0.25em 0;
}

.note {
    font-style: italic;
}

.tags {
    opacity: 0.7;
    font-size: 0.9em;
    margin-left: 0.3em;
}

.nested {
    margin-left: 1.5em;
    border-left: 2px solid var(--color-button-border);
    padding-left: 0.5em;
}
</style>
