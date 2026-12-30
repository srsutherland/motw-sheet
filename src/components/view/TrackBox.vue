<template>
<FontAwesomeIcon
    class="track-box"
    :icon="filled ? faSquareFilled : faSquare"
    :data-filled="filled"
    width-auto
/>
</template>

<script setup>
import { faSquare } from '@fortawesome/free-regular-svg-icons';
import { faSquare as faSquareFilled } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';

const props = defineProps({
    filled: Boolean,
});
</script>

<style scoped>
/* (whole pixels, so that the gaps are drawn equal) */
.track-box {
    margin: 0 1px;
}
</style>
