<template>
<button :class="{plus: plus, minus: minus}">
    <FontAwesomeIcon :icon="plus ? faPlus : faMinus" />
</button>
</template>

<script setup>
import { faMinus, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';

const props = defineProps({
    plus: Boolean,
    minus: Boolean,
});
</script>

<style scoped>
button {
    padding: 0;
    width: 1em;
    height: 1em;
    border-radius: 1em;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    vertical-align: middle;
    color: var(--color-text);
}

svg {
    font-size: 0.7em;
}

button.plus {
    margin-right: 0.5em;
}

button.minus {
    margin-left: 0.5em;
}

</style>
