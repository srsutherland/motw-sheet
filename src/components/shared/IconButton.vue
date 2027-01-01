<template>
<button type="button" class="icon-button">
    <FontAwesomeIcon :icon="icon" />
</button>
</template>

<script setup>
// A square button that's only an icon; its `title` says what it does
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';

const props = defineProps({
    icon: { type: Object, required: true },
});
</script>

<style scoped>
.icon-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 1.75em;
    height: 1.75em;
    margin: 0 0.25em;
    padding: 0;
    border: 1px solid var(--color-button-border);
    border-radius: 5px;
    background-color: var(--color-button-background);
    color: var(--color-text);
    font-size: 0.8rem;
    vertical-align: middle;
    box-shadow: none;
    cursor: pointer;
}
</style>
