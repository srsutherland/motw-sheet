<template>
<section id="main">
    <button @click="$emit('change-view', 'new')">New Hunter</button>
    <label class="button">
        Import Hunter
        <input type="file" accept=".json,application/json" @change="onImport" hidden />
    </label>
</section>
<section id="hunters" v-if="hunters.length">
    <h2 v-if="filter">Hunters matching “{{ filter.query }}”</h2>
    <h2 v-else>Hunters</h2>
    <p v-if="filter">
        <a href="?" @click.prevent="$emit('change-view', 'action')">All hunters</a>
    </p>
    <ul>
        <li v-for="entry in shown" :key="entry.uid">
            <span
                v-if="entry.problem"
                :title="entry.problem === 'old format' ? OLD_FORMAT : ''"
            >
                {{ entry.label || entry.uid }} ({{ entry.problem }})
            </span>
            <a
                v-else
                :href="`?view=${encodeURIComponent(keys.get(entry.uid))}`"
                @click.prevent="$emit('change-view', 'view', entry.hunter)"
            >
                {{ entry.hunter.playbook?.emoji }} {{ entry.hunter.toString() }}
            </a>
            <button @click="onDownload(entry)" title="Download as saved">
                <FontAwesomeIcon :icon="faDownload" />
            </button>
            <button @click="onDelete(entry)" title="Delete">
                <FontAwesomeIcon :icon="faTrash" />
            </button>
        </li>
    </ul>
</section>
</template>

<script setup>
import { computed, ref } from 'vue';
import { faDownload, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import { listHunters, deleteHunter, downloadSaved, importHunter, savedTitles } from '@/Storage';
import { routeKeys } from '@/Routes';

const props = defineProps({
    filter: Object, // { query, uids }: only the hunters a URL matched
});
const emit = defineEmits(['change-view']);

const OLD_FORMAT = 'Saved by an older version of the app';

const hunters = ref(listHunters());
const keys = ref(routeKeys(savedTitles())); // uid -> the key in its URL
const shown = computed(() => (props.filter
    ? hunters.value.filter((entry) => props.filter.uids.includes(entry.uid))
    : hunters.value));

const refresh = () => {
    hunters.value = listHunters();
    keys.value = routeKeys(savedTitles());
};

/**
 * An entry's name, for messages and file names.
 * @param {object} entry - from listHunters
 * @returns {string}
 */
const labelOf = (entry) => entry.hunter?.toString() || entry.label || entry.uid;

const onDownload = (entry) => {
    downloadSaved(entry.uid, labelOf(entry));
};

const onDelete = (entry) => {
    const label = labelOf(entry);
    if (confirm(`Delete ${label}? This can't be undone.`)) {
        deleteHunter(entry.uid);
        refresh();
    }
};

const onImport = async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
        const hunter = await importHunter(file);
        if (hunter) {
            emit('change-view', 'view', hunter);
        }
    } catch (e) {
        alert(`Couldn't import ${file.name}: ${e.message}`);
    }
};
</script>

<style scoped>
section {
    max-width: 50em;
    margin: 0 auto;
    padding: 1em;
}

section#main {
    display: flex;
    justify-content: center;
    gap: 1em;
}

button, .button {
    padding: 0.5em 1em;
    border: 1px solid var(--color-button-border);
    border-radius: 5px;
    background-color: var(--color-button-background);
    cursor: pointer;
    font: inherit;
    font-size: 0.8em;
}

li {
    margin: 0.5em 0;
}

li button {
    margin-left: 0.5em;
    padding: 0 0.3em;
}
</style>
