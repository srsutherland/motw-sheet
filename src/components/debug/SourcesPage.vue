<template>
<section class="sources-page">
    <h1>Sources</h1>
    <p v-if="!index.files.length">
        No sources: the <code>sources/</code> submodule isn't checked out, or this isn't the dev
        server (<code>npm run dev</code>).
    </p>
    <template v-else>
        <p class="paths">
            <label>
                <input v-model="onDisk" type="radio" :value="false" />
                Served
            </label>
            <label>
                <input v-model="onDisk" type="radio" :value="true" />
                On disk
            </label>
            <code>{{ base }}</code>
        </p>
        <p v-if="onDisk" class="note">
            Browsers may not open <code>file://</code> links from this page: copy the link instead.
        </p>
        <SourcesTree :folder="tree" :base="base" />
    </template>
</section>
</template>

<script setup>
// ?sources: the sources submodule's files (sources/README.md), linked where the dev server
// serves them, or on disk.
import { computed, ref } from 'vue';
import index from 'virtual:sources-index';
import SourcesTree from './SourcesTree.vue';

const props = defineProps({});
const emit = defineEmits(['change-view']);

const onDisk = ref(false);
const base = computed(() => (onDisk.value
    ? `${index.root}/`
    : `${location.origin}${import.meta.env.BASE_URL}sources/`));

/**
 * Paths as a folder tree: { name, path, folders, files }, folders first, each by name.
 * @param {string[]} paths - "md/the-mundane.md", ...
 * @returns {object} the root folder
 */
const treeOf = (paths) => {
    const root = { name: '', path: '', folders: [], files: [] };
    for (const path of paths) {
        const parts = path.split('/');
        const name = parts.pop();
        let folder = root;
        for (const part of parts) {
            let next = folder.folders.find((f) => f.name === part);
            if (!next) {
                next = { name: part, path: `${folder.path}${part}/`, folders: [], files: [] };
                folder.folders.push(next);
            }
            folder = next;
        }
        folder.files.push({ name, path });
    }
    const sort = (folder) => {
        folder.folders.sort((a, b) => a.name.localeCompare(b.name));
        folder.files.sort((a, b) => a.name.localeCompare(b.name));
        folder.folders.forEach(sort);
    };
    sort(root);
    return root;
};

const tree = treeOf(index.files);
</script>

<style scoped>
.paths label {
    margin-right: 1em;
}

.note {
    opacity: 0.7;
    font-size: 0.9em;
}
</style>
