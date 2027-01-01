<template>
<ul class="sources-tree">
    <li v-for="sub in folders" :key="sub.path" class="folder">
        <details open>
            <summary>
                <strong><span class="faint">{{ sub.prefix }}</span>{{ sub.stem }}/</strong>
            </summary>
            <SourcesTree :folder="sub" :base="base" />
        </details>
    </li>
    <li v-for="file in files" :key="file.path" class="file">
        <a :href="hrefOf(file.path)" target="_blank">
            <FontAwesomeIcon
                class="file-icon"
                :icon="ICONS[file.type] ?? faFile"
                :data-type="file.type"
            />
            <span class="faint">{{ file.prefix }}</span>
            <span>{{ file.stem }}</span>
            <span class="faint">{{ file.extension }}</span>
        </a>
    </li>
</ul>
</template>

<script setup>
// One folder of ?sources, its sub-folders nested in it
import { computed } from 'vue';
import {
    faFile, faFileCode, faFileLines, faFilePdf, faFont,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';

const props = defineProps({
    folder: { type: Object, required: true }, // { name, path, folders, files }
    base: { type: String, required: true }, // what a file's path is relative to (ends in "/")
});

// By extension (their colors are in the styles below)
const ICONS = {
    css: faFileCode,
    html: faFileCode,
    md: faFileLines,
    otf: faFont,
    pdf: faFilePdf,
    py: faFileCode,
    txt: faFileLines,
};

// What many names start with
const re_commonPrefix = /^(?:Monster-of-the-Week-|the-)/;
const re_extension = /\.[^.]+$/;

const folders = computed(() => props.folder.folders.map((sub) => {
    const prefix = sub.name.match(re_commonPrefix)?.[0] ?? '';
    return { ...sub, prefix, stem: sub.name.slice(prefix.length) };
}));

const files = computed(() => props.folder.files.map((file) => {
    const prefix = file.name.match(re_commonPrefix)?.[0] ?? '';
    const extension = file.name.match(re_extension)?.[0] ?? '';
    return {
        ...file,
        prefix,
        stem: file.name.slice(prefix.length, file.name.length - extension.length),
        extension,
        type: extension.slice(1).toLowerCase(),
    };
}));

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

/* the line down from a folder's marker */
.sources-tree .sources-tree {
    margin-left: 0.35em;
    border-left: 1px solid light-dark(#bbbbbb, #555555);
}

.folder {
    margin-top: 0.25em;
}

/* Each --tint is the dark mode color; light mode mixes --tint-share of it with dark grey */
summary, .file > a, .file-icon {
    color: light-dark(color-mix(in srgb, var(--tint) var(--tint-share), #333333), var(--tint));
}

summary {
    --tint: #ffeb99;
    --tint-share: 35%;
    width: fit-content;
    cursor: pointer;
}

summary strong {
    color: inherit;
}

.file > a {
    --tint: white;
    --tint-share: 30%;
    text-decoration: underline;
    text-decoration-color: color-mix(in srgb, currentColor 50%, transparent);
}

.file:nth-child(odd of .file) > a {
    --tint: #88c4ff;
    --tint-share: 60%;
}

.file-icon {
    --tint: #bbbbbb;
    --tint-share: 75%;
    margin-right: 0.35em;
}

.file-icon[data-type="css"] { --tint: #bb88ff; }
.file-icon[data-type="html"] { --tint: #ff9955; }
.file-icon[data-type="md"] { --tint: #55bbff; }
.file-icon[data-type="pdf"] { --tint: #ff6666; }
.file-icon[data-type="py"] { --tint: #66cc88; }

.faint {
    color: color-mix(in srgb, currentColor 50%, transparent);
}
</style>
