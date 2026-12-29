<template>
<section v-if="errors.length" class="errors" role="alert">
    <h2>Something went wrong</h2>
    <slot name="message">
        <p>Part of the page may be missing or out of date. Reloading it may help.</p>
    </slot>
    <!-- the first is usually the cause of the rest -->
    <details v-for="(error, i) in errors" :key="error.text" :open="i === 0">
        <summary>{{ error.title }}</summary>
        <pre>{{ error.text }}</pre>
    </details>
    <button type="button" @click="reload">Reload</button>
    <button type="button" @click="errors = []">Dismiss</button>
</section>
<slot />
</template>

<script setup>
// Shows the errors thrown by anything inside it (rendering, event handlers, watchers...) with
// their stack traces, above its content. The content stays: a component that can't render is
// left blank, and the rest keeps working.
import { onErrorCaptured, ref } from 'vue';

const props = defineProps({});

const errors = ref([]); // { title, text }, each once

/**
 * An error with its stack trace. Only some browsers start the trace with the message.
 * @param {*} error - what was thrown
 * @returns {{ title: string, text: string }}
 */
const describe = (error) => {
    const title = String(error);
    const stack = error?.stack ?? '';
    return { title, text: stack.startsWith(title) ? stack : `${title}\n${stack}`.trim() };
};

/**
 * Show an error, unless it's shown already.
 * @param {*} error - what was thrown
 * @returns {void}
 */
const show = (error) => {
    const described = describe(error);
    if (!errors.value.some(({ text }) => text === described.text)) {
        errors.value.push(described);
    }
};

// Not stopped here: it's also logged, and shown in Vite's overlay in development (main.js)
onErrorCaptured((error) => show(error));

const reload = () => location.reload();

defineExpose({ show });
</script>

<style scoped>
.errors {
    margin: 1em;
    padding: 0.5em 1em 1em;
    border: 2px solid var(--color-error, crimson);
    border-radius: 5px;
}

.errors h2 {
    margin: 0;
}

summary {
    cursor: pointer;
    font-weight: bold;
}

pre {
    overflow-x: auto;
    font-size: 0.85em;
}

button + button {
    margin-left: 0.5em;
}
</style>
