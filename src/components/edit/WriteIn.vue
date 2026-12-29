<template>
<input
    v-if="type"
    :type="type"
    :name="name"
    :checked="checked"
    :disabled="disabled"
    @mousedown.prevent
    @change="onBox"
/>
<input
    ref="field"
    type="text"
    class="textbox"
    placeholder="write your own"
    :value="shownText"
    :disabled="disabled"
    @focus="onFocus"
    @input="draft = $event.target.value"
    @change="onChange"
    @blur="onBlur"
/>
</template>

<script>
import { reactive } from 'vue';

// What was typed into each write-in, by owner object and id: unchecking keeps it, checking
// again brings it back, for as long as the page is open (a popup closing included).
const drafts = reactive(new WeakMap());
</script>

<script setup>
// A "write your own" option: a checkbox or radio (or neither) and its text field. Focusing the
// field checks it; leaving it empty unchecks it; unchecking keeps the text in the field.
// The parent stores the choice: `check` (with the text, possibly empty), `text`, `uncheck`.
import { computed, nextTick, ref, toRaw, watch } from 'vue';

const props = defineProps({
    type: { type: String, default: 'checkbox' }, // "checkbox", "radio", or "" (the field alone)
    name: String, // radio group
    checked: Boolean,
    text: { type: String, default: '' }, // the stored text
    disabled: Boolean,
    owner: Object, // the object the text is stored in (for keeping drafts)
    id: { type: String, required: true }, // this write-in, within its owner
});

const emit = defineEmits(['check', 'text', 'uncheck']);

const field = ref(null);

const draft = computed({
    get: () => (props.owner ? drafts.get(toRaw(props.owner))?.[props.id] : undefined),
    set: (text) => {
        const owner = props.owner && toRaw(props.owner);
        if (!owner) {
            return;
        }
        if (!drafts.has(owner)) {
            drafts.set(owner, {});
        }
        drafts.get(owner)[props.id] = text;
    },
});

// the stored text, kept as the draft for when it's unchecked (another radio picked)
watch(() => [props.checked, props.text], ([checked, text]) => {
    if (checked) {
        draft.value = text;
    }
}, { immediate: true });

const shownText = computed(() => (props.checked ? props.text : draft.value ?? props.text));

const current = () => field.value.value.trim();

/**
 * The box (or radio) changed: checking moves to the field, keeping its text.
 * @param {Event} event
 */
const onBox = async (event) => {
    if (event.target.checked) {
        emit('check', current());
        await nextTick();
        field.value.focus();
        return;
    }
    emit('uncheck');
    // the box doesn't take focus (mousedown), so a field being typed in still has it
    await nextTick();
    if (document.activeElement === field.value) {
        field.value.blur();
    }
};

const onFocus = () => {
    if (!props.checked && !props.disabled) {
        emit('check', current());
    }
};

const onChange = () => {
    if (props.checked) {
        emit('text', current());
    }
};

const onBlur = () => {
    if (props.checked && !current()) {
        emit('uncheck');
    }
};
</script>
