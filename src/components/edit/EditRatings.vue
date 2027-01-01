<template>
<section id="edit-ratings">
    <fieldset>
        <legend>{{ hunter.playbook.ratings_base.heading ?? 'Ratings, pick one line:' }}</legend>
        <div v-for="(line, i) in lines" :key="i" class="line">
            <label>
                <input type="radio" :value="i" v-model="picked" />
                <span v-if="isCustom(line)">Custom:</span>
                <span v-else v-html="ratingLineHtml(line)"></span>
            </label>
            <template v-if="isCustom(line)">
                <template v-for="(value, rating) in line" :key="rating">
                    <label v-if="Array.isArray(value)">
                        <span class="name rating-name">{{ rating }}</span>
                        <select
                            :value="numbersFor(i)[rating]"
                            :disabled="picked !== i"
                            @change="hunter.ratings_base[rating] = Number($event.target.value)"
                        >
                            <option v-for="number in value" :key="number" :value="number">
                                {{ signed(number) }}
                            </option>
                        </select>
                    </label>
                    <span v-else v-html="ratingLineHtml({ [rating]: value })"></span>
                </template>
            </template>
        </div>
    </fieldset>
</section>
</template>

<script setup>
// The ratings lines, one picked; a custom line has a dropdown for each rating with a list
import { computed, ref } from 'vue';
import { useHunter } from '@/HunterContext';
import { ratingLineHtml, signed } from '@/Format';

const hunter = useHunter();
const lines = computed(() => hunter.value.playbook.ratings_base.options);

const isCustom = (line) => Object.values(line).some(Array.isArray);

// Whether the hunter's numbers can come from a line
const fits = (line) => !!hunter.value.ratings_base && Object.entries(line)
    .every(([rating, value]) => [value].flat().includes(hunter.value.ratings_base[rating]));

const lastPicked = ref(-1); // on this page: the numbers can fit more than one line
const kept = ref({}); // line index -> its numbers when another line was picked

const picked = computed({
    get: () => {
        if (lines.value[lastPicked.value] && fits(lines.value[lastPicked.value])) {
            return lastPicked.value;
        }
        const plain = lines.value.findIndex((line) => !isCustom(line) && fits(line));
        return plain >= 0 ? plain : lines.value.findIndex(fits);
    },
    set: (i) => {
        const numbers = numbersFor(i);
        if (picked.value >= 0) {
            kept.value[picked.value] = { ...hunter.value.ratings_base };
        }
        hunter.value.ratings_base = numbers;
        lastPicked.value = i;
    },
});

const nearest = (numbers, to) => numbers
    .reduce((best, n) => (Math.abs(n - to) < Math.abs(best - to) ? n : best));

/**
 * A line's numbers: the hunter's if it's picked, else those it would start with (the ones it
 * had before, or the nearest to the hunter's).
 * @param {number} i - the line's index
 * @returns {object} rating -> number
 */
const numbersFor = (i) => {
    const from = hunter.value.ratings_base;
    if (picked.value === i) {
        return from;
    }
    return kept.value[i] ?? Object.fromEntries(Object.entries(lines.value[i])
        .map(([rating, value]) => [rating, nearest([value].flat(), from?.[rating] ?? 0)]));
};
</script>

<style scoped>
.line {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 0.75em;
}

.rating-name {
    margin-right: 0.3em;
    text-transform: capitalize;
}
</style>
