<template>
<ul class="sources-tree">
    <li v-for="sub in folder.folders" :key="sub.path" class="folder">
        <strong>{{ sub.name }}/</strong>
        <SourcesTree :folder="sub" :base="base" />
    </li>
    <li v-for="file in folder.files" :key="file.path">
        <a :href="hrefOf(file.path)" target="_blank">{{ file.name }}</a>
    </li>
</ul>
</template>

<script setup>
// One folder of ?sources, its sub-folders nested in it
const props = defineProps({
    folder: { type: Object, required: true }, // { name, path, folders, files }
    base: { type: String, required: true }, // what a file's path is relative to (ends in "/")
});

/**
 * A file's link: its path under the base, each part URL-encoded.
 * @param {string} path - "pdf/books/Some Book.pdf"
 * @returns {string} the URL
 */
const hrefOf = (path) => props.base + path.split('/').map(encodeURIComponent).join('/');
</script>

<style scoped>
.sources-tree {
    list-style: none;
    padding-left: 1.25em;
    margin: 0.1em 0;
}

.folder {
    margin-top: 0.25em;
}

a {
    text-decoration: underline;
}
</style>
